// InventoryService: the business logic of the blood bank.
//  - donor registration and donation intake (with eligibility check)
//  - unit testing workflow (state machine)
//  - compatibility-aware matching + FEFO (First Expiry, First Out) issuing
//  - emergency priority queue and expiry handling
import { addDays } from "./dates";
import { Database } from "./database";
import {
  BLOOD_GROUPS, BloodBankError, BloodGroup, BloodRequest, BloodUnit, COMPONENTS,
  Component, Donation, Donor, SHELF_LIFE_DAYS, URGENCIES, Urgency,
} from "./models";

/** Donor groups each recipient group can safely receive (red cells / whole blood). */
export const COMPATIBLE_DONORS: Record<BloodGroup, BloodGroup[]> = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": ["AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"],
};

const URGENCY_RANK: Record<Urgency, number> = { Critical: 0, Urgent: 1, Routine: 2 };

export class InventoryService {
  constructor(private db: Database) {}

  // ------------------------------------------------------------ donors & donations
  registerDonor(i: {
    name: string; bloodGroup: BloodGroup; age: number; weightKg: number; phone: string;
  }): Donor {
    if (!i.name?.trim()) throw new BloodBankError("Name is required");
    if (!BLOOD_GROUPS.includes(i.bloodGroup)) throw new BloodBankError("Invalid blood group");
    if (!Number.isFinite(i.age) || i.age < 1 || i.age > 120) throw new BloodBankError("Invalid age");
    if (!Number.isFinite(i.weightKg) || i.weightKg < 1) throw new BloodBankError("Invalid weight");
    const donor = new Donor(
      this.db.nextId("D"), i.name.trim(), i.bloodGroup, i.age, i.weightKg, i.phone ?? ""
    );
    this.db.donors.push(donor);
    return donor;
  }

  /** Record a donation: eligibility is enforced, a new unit starts in `Collected`. */
  recordDonation(donorId: string, component: Component, staffId: string, today: string) {
    const donor = this.db.donors.find((d) => d.id === donorId);
    if (!donor) throw new BloodBankError("Donor not found", 404);
    if (!COMPONENTS.includes(component)) throw new BloodBankError("Invalid component");
    const check = donor.checkEligibility(today);
    if (!check.eligible)
      throw new BloodBankError("Donor not eligible: " + check.reasons.join("; "), 422);

    const unit = new BloodUnit(
      this.db.nextId("B"), donor.bloodGroup, component, donor.id,
      today, addDays(today, SHELF_LIFE_DAYS[component])
    );
    const donation = new Donation(this.db.nextId("DN"), donor.id, unit.id, today, staffId);
    donor.lastDonationDate = today;
    this.db.units.push(unit);
    this.db.donations.push(donation);
    return { unit, donation };
  }

  // ------------------------------------------------------------ unit workflow
  private unit(id: string): BloodUnit {
    const u = this.db.units.find((x) => x.id === id);
    if (!u) throw new BloodBankError("Blood unit not found", 404);
    return u;
  }

  startTesting(unitId: string): BloodUnit {
    const u = this.unit(unitId);
    u.transitionTo("Testing");
    return u;
  }

  finishTesting(unitId: string, passed: boolean): BloodUnit {
    const u = this.unit(unitId);
    u.transitionTo(passed ? "Available" : "Discarded");
    return u;
  }

  /** Move every Available unit past its expiry date to `Expired`. */
  sweepExpiry(today: string): number {
    let n = 0;
    for (const u of this.db.units)
      if (u.status === "Available" && u.expiresOn < today) { u.transitionTo("Expired"); n++; }
    return n;
  }

  // ------------------------------------------------------------ requests
  createRequest(i: {
    hospitalId: string; bloodGroup: BloodGroup; component: Component;
    unitsRequired: number; urgency: Urgency; note?: string;
  }, today: string): BloodRequest {
    if (!this.db.hospitals.some((h) => h.id === i.hospitalId))
      throw new BloodBankError("Hospital not found", 404);
    if (!BLOOD_GROUPS.includes(i.bloodGroup)) throw new BloodBankError("Invalid blood group");
    if (!COMPONENTS.includes(i.component)) throw new BloodBankError("Invalid component");
    if (!URGENCIES.includes(i.urgency)) throw new BloodBankError("Invalid urgency");
    if (!Number.isInteger(i.unitsRequired) || i.unitsRequired < 1 || i.unitsRequired > 10)
      throw new BloodBankError("Units required must be between 1 and 10");
    const seq = this.db.counters["REQSEQ"] = (this.db.counters["REQSEQ"] ?? 0) + 1;
    const r = new BloodRequest(
      this.db.nextId("R"), i.hospitalId, i.bloodGroup, i.component,
      i.unitsRequired, i.urgency, today, seq, "Pending", [], i.note ?? ""
    );
    this.db.requests.push(r);
    return r;
  }

  /** Pending requests, most urgent first, then oldest first. */
  pendingQueue(): BloodRequest[] {
    return this.db.requests
      .filter((r) => r.status === "Pending")
      .sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.seq - b.seq);
  }

  /**
   * Candidate units for a request, best first:
   *  1. exact blood-group matches, 2. compatible substitutes, 3. O- last (kept for emergencies);
   *  within each rank the unit that expires soonest goes first (FEFO).
   *  Compatibility substitution applies to WholeBlood/RedCells; platelets and plasma are exact-match only.
   */
  findMatches(req: BloodRequest, today: string): BloodUnit[] {
    const flexible = req.component === "WholeBlood" || req.component === "RedCells";
    const allowed = flexible ? COMPATIBLE_DONORS[req.bloodGroup] : [req.bloodGroup];
    const rank = (u: BloodUnit) =>
      u.bloodGroup === req.bloodGroup ? 0 : u.bloodGroup === "O-" ? 2 : 1;
    return this.db.units
      .filter((u) =>
        u.status === "Available" && u.component === req.component &&
        u.expiresOn >= today && allowed.includes(u.bloodGroup))
      .sort((a, b) => rank(a) - rank(b) || a.expiresOn.localeCompare(b.expiresOn));
  }

  /** Approve: reserve the best-matching units (FEFO). Fails if stock is insufficient. */
  approveRequest(requestId: string, today: string): BloodRequest {
    const req = this.request(requestId);
    this.sweepExpiry(today);
    const matches = this.findMatches(req, today);
    if (matches.length < req.unitsRequired)
      throw new BloodBankError(
        `Insufficient stock: ${matches.length} of ${req.unitsRequired} units available`, 409);
    const chosen = matches.slice(0, req.unitsRequired);
    req.transitionTo("Approved");
    chosen.forEach((u) => u.transitionTo("Reserved"));
    req.reservedUnitIds = chosen.map((u) => u.id);
    return req;
  }

  /** Fulfil: hand over the reserved units. */
  fulfilRequest(requestId: string): BloodRequest {
    const req = this.request(requestId);
    req.transitionTo("Fulfilled");
    req.reservedUnitIds.forEach((id) => this.unit(id).transitionTo("Issued"));
    return req;
  }

  /** Reject: any reserved units go back to stock. */
  rejectRequest(requestId: string, reason: string): BloodRequest {
    const req = this.request(requestId);
    req.transitionTo("Rejected");
    req.reservedUnitIds.forEach((id) => this.unit(id).transitionTo("Available"));
    req.reservedUnitIds = [];
    req.note = reason || req.note;
    return req;
  }

  private request(id: string): BloodRequest {
    const r = this.db.requests.find((x) => x.id === id);
    if (!r) throw new BloodBankError("Request not found", 404);
    return r;
  }

  // ------------------------------------------------------------ reports
  stockSummary(today: string): Record<BloodGroup, number> {
    const out = Object.fromEntries(BLOOD_GROUPS.map((g) => [g, 0])) as Record<BloodGroup, number>;
    for (const u of this.db.units)
      if (u.status === "Available" && u.expiresOn >= today) out[u.bloodGroup]++;
    return out;
  }

  expiringSoon(today: string, days = 3): BloodUnit[] {
    return this.db.units
      .filter((u) => u.status === "Available" && u.daysToExpiry(today) <= days && u.expiresOn >= today)
      .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
  }
}
