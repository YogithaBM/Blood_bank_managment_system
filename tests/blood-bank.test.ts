// Test suite. Test names start with the test-case ID (TCxx) and the requirement (FRx) they verify.
import { beforeEach, describe, expect, it } from "vitest";
import { Database } from "@/lib/database";
import { InventoryService } from "@/lib/inventory";
import { BloodBankError, BloodUnit, Donor } from "@/lib/models";
import { seedDatabase } from "@/lib/seed";

const TODAY = "2026-11-24";
let db: Database;
let svc: InventoryService;

beforeEach(() => {
  db = new Database();
  svc = new InventoryService(db);
});

/** helper: add a unit directly with a given status/expiry */
function addUnit(group: any, component: any, expiresOn: string, status: any = "Available") {
  const u = new BloodUnit(db.nextId("B"), group, component, "D-001", "2026-11-01", expiresOn, status);
  db.units.push(u);
  return u;
}
function addHospital() {
  db.hospitals.push({ id: "H-001", name: "Test Hospital", city: "X", role: "Hospital" } as any);
}
const donorInput = { name: "Test Donor", bloodGroup: "O+" as const, age: 30, weightKg: 70, phone: "1" };

describe("FR1 Donor registration", () => {
  it("TC01 registers a valid donor and assigns an ID", () => {
    const d = svc.registerDonor(donorInput);
    expect(d.id).toBe("D-001");
    expect(db.donors).toHaveLength(1);
  });
  it("TC02 rejects missing name, bad blood group and bad age", () => {
    expect(() => svc.registerDonor({ ...donorInput, name: " " })).toThrow(BloodBankError);
    expect(() => svc.registerDonor({ ...donorInput, bloodGroup: "Z+" as any })).toThrow("Invalid blood group");
    expect(() => svc.registerDonor({ ...donorInput, age: 0 })).toThrow("Invalid age");
  });
});

describe("FR2 Donor eligibility", () => {
  it("TC03 healthy adult with no previous donation is eligible", () => {
    const d = svc.registerDonor(donorInput);
    expect(d.checkEligibility(TODAY)).toEqual({ eligible: true, reasons: [] });
  });
  it("TC04 under-age donor (17) is not eligible", () => {
    const d = svc.registerDonor({ ...donorInput, age: 17 });
    expect(d.checkEligibility(TODAY).eligible).toBe(false);
  });
  it("TC05 donor under 50 kg is not eligible", () => {
    const d = svc.registerDonor({ ...donorInput, weightKg: 49 });
    expect(d.checkEligibility(TODAY).reasons[0]).toContain("Weight");
  });
  it("TC06 donor who gave blood 30 days ago is not eligible; 90 days ago is eligible", () => {
    const d = svc.registerDonor(donorInput);
    d.lastDonationDate = "2026-10-25"; // 30 days
    expect(d.checkEligibility(TODAY).eligible).toBe(false);
    d.lastDonationDate = "2026-08-26"; // 90 days
    expect(d.checkEligibility(TODAY).eligible).toBe(true);
  });
});

describe("FR3 Record donation", () => {
  it("TC07 creates a Collected unit with correct expiry and updates last donation date", () => {
    const d = svc.registerDonor(donorInput);
    const { unit } = svc.recordDonation(d.id, "RedCells", "S-001", TODAY);
    expect(unit.status).toBe("Collected");
    expect(unit.expiresOn).toBe("2027-01-05"); // +42 days
    expect(d.lastDonationDate).toBe(TODAY);
  });
  it("TC08 platelets expire after 5 days", () => {
    const d = svc.registerDonor(donorInput);
    const { unit } = svc.recordDonation(d.id, "Platelets", "S-001", TODAY);
    expect(unit.expiresOn).toBe("2026-11-29");
  });
  it("TC09 ineligible donor cannot donate; no unit is created", () => {
    const d = svc.registerDonor({ ...donorInput, weightKg: 40 });
    expect(() => svc.recordDonation(d.id, "RedCells", "S-001", TODAY)).toThrow("not eligible");
    expect(db.units).toHaveLength(0);
  });
  it("TC10 second donation on the same day is blocked by the 90-day rule", () => {
    const d = svc.registerDonor(donorInput);
    svc.recordDonation(d.id, "RedCells", "S-001", TODAY);
    expect(() => svc.recordDonation(d.id, "RedCells", "S-001", TODAY)).toThrow("not eligible");
  });
});

describe("FR4 Unit testing workflow (state machine)", () => {
  it("TC11 Collected -> Testing -> Available", () => {
    const u = addUnit("O+", "RedCells", "2027-01-01", "Collected");
    svc.startTesting(u.id);
    expect(u.status).toBe("Testing");
    svc.finishTesting(u.id, true);
    expect(u.status).toBe("Available");
  });
  it("TC12 failed screening moves unit to Discarded", () => {
    const u = addUnit("O+", "RedCells", "2027-01-01", "Testing");
    svc.finishTesting(u.id, false);
    expect(u.status).toBe("Discarded");
  });
  it("TC13 illegal transition (Collected -> Available) is rejected", () => {
    const u = addUnit("O+", "RedCells", "2027-01-01", "Collected");
    expect(() => svc.finishTesting(u.id, true)).toThrow("Illegal unit transition");
    expect(u.status).toBe("Collected");
  });
});

describe("FR5/FR6 Requests and emergency priority queue", () => {
  beforeEach(addHospital);
  const base = { hospitalId: "H-001", bloodGroup: "A+" as const, component: "RedCells" as const, unitsRequired: 1 };
  it("TC14 creates a Pending request", () => {
    const r = svc.createRequest({ ...base, urgency: "Routine" }, TODAY);
    expect(r.status).toBe("Pending");
  });
  it("TC15 rejects 0 units, 11 units and unknown hospital", () => {
    expect(() => svc.createRequest({ ...base, unitsRequired: 0, urgency: "Routine" }, TODAY)).toThrow();
    expect(() => svc.createRequest({ ...base, unitsRequired: 11, urgency: "Routine" }, TODAY)).toThrow();
    expect(() => svc.createRequest({ ...base, hospitalId: "H-999", urgency: "Routine" }, TODAY)).toThrow("Hospital not found");
  });
  it("TC16 queue orders Critical before Urgent before Routine, oldest first within a level", () => {
    const a = svc.createRequest({ ...base, urgency: "Routine" }, TODAY);
    const b = svc.createRequest({ ...base, urgency: "Critical" }, TODAY);
    const c = svc.createRequest({ ...base, urgency: "Urgent" }, TODAY);
    const d = svc.createRequest({ ...base, urgency: "Critical" }, TODAY);
    expect(svc.pendingQueue().map((r) => r.id)).toEqual([b.id, d.id, c.id, a.id]);
  });
});

describe("FR7/FR8 Compatibility matching and FEFO issuing", () => {
  beforeEach(addHospital);
  const req = (group: any, component: any = "RedCells", n = 1) =>
    svc.createRequest({ hospitalId: "H-001", bloodGroup: group, component, unitsRequired: n, urgency: "Routine" }, TODAY);

  it("TC17 exact group is preferred over a compatible substitute", () => {
    addUnit("O+", "RedCells", "2026-12-01"); // expires sooner but is only a substitute
    const exact = addUnit("A+", "RedCells", "2027-01-01");
    const m = svc.findMatches(req("A+"), TODAY);
    expect(m[0].id).toBe(exact.id);
  });
  it("TC18 FEFO: among exact matches the earliest expiry is issued first", () => {
    const late = addUnit("A+", "RedCells", "2027-01-10");
    const early = addUnit("A+", "RedCells", "2026-12-05");
    expect(svc.findMatches(req("A+"), TODAY).map((u) => u.id)).toEqual([early.id, late.id]);
  });
  it("TC19 compatible substitute is used when exact group is out of stock", () => {
    const o = addUnit("O+", "RedCells", "2027-01-01");
    const r = svc.approveRequest(req("A+").id, TODAY);
    expect(r.reservedUnitIds).toEqual([o.id]);
  });
  it("TC20 incompatible group is never matched (A+ patient cannot receive B+)", () => {
    addUnit("B+", "RedCells", "2027-01-01");
    expect(svc.findMatches(req("A+"), TODAY)).toHaveLength(0);
  });
  it("TC21 O- is kept as the last resort (used only after other substitutes)", () => {
    const oNeg = addUnit("O-", "RedCells", "2026-12-01");
    const oPos = addUnit("O+", "RedCells", "2027-01-01");
    expect(svc.findMatches(req("A+"), TODAY).map((u) => u.id)).toEqual([oPos.id, oNeg.id]);
  });
  it("TC22 platelets are matched on exact group only", () => {
    addUnit("O+", "Platelets", "2026-11-28");
    expect(svc.findMatches(req("A+", "Platelets"), TODAY)).toHaveLength(0);
  });
  it("TC23 units that are not Available (Testing, Reserved, Expired date) are never matched", () => {
    addUnit("A+", "RedCells", "2027-01-01", "Testing");
    addUnit("A+", "RedCells", "2027-01-01", "Reserved");
    addUnit("A+", "RedCells", "2026-11-20", "Available"); // already past expiry
    expect(svc.findMatches(req("A+"), TODAY)).toHaveLength(0);
  });
});

describe("FR9 Request lifecycle: approve, fulfil, reject", () => {
  beforeEach(addHospital);
  const make = (n = 1) =>
    svc.createRequest({ hospitalId: "H-001", bloodGroup: "A+", component: "RedCells", unitsRequired: n, urgency: "Urgent" }, TODAY);

  it("TC24 approve reserves units; fulfil issues them", () => {
    const u = addUnit("A+", "RedCells", "2027-01-01");
    const r = make();
    svc.approveRequest(r.id, TODAY);
    expect(r.status).toBe("Approved");
    expect(u.status).toBe("Reserved");
    svc.fulfilRequest(r.id);
    expect(r.status).toBe("Fulfilled");
    expect(u.status).toBe("Issued");
  });
  it("TC25 approve fails with 'Insufficient stock' and changes nothing", () => {
    const u = addUnit("A+", "RedCells", "2027-01-01");
    const r = make(2);
    expect(() => svc.approveRequest(r.id, TODAY)).toThrow("Insufficient stock");
    expect(r.status).toBe("Pending");
    expect(u.status).toBe("Available");
  });
  it("TC26 rejecting an Approved request releases reserved units back to stock", () => {
    const u = addUnit("A+", "RedCells", "2027-01-01");
    const r = make();
    svc.approveRequest(r.id, TODAY);
    svc.rejectRequest(r.id, "Patient transferred");
    expect(r.status).toBe("Rejected");
    expect(u.status).toBe("Available");
  });
  it("TC27 cannot fulfil a Pending request or approve twice", () => {
    addUnit("A+", "RedCells", "2027-01-01");
    addUnit("A+", "RedCells", "2027-01-02");
    const r = make();
    expect(() => svc.fulfilRequest(r.id)).toThrow("Illegal request transition");
    svc.approveRequest(r.id, TODAY);
    expect(() => svc.approveRequest(r.id, TODAY)).toThrow("Illegal request transition");
  });
});

describe("FR10 Expiry handling and FR11 stock summary", () => {
  it("TC28 sweepExpiry marks past-date Available units as Expired", () => {
    const old = addUnit("A+", "RedCells", "2026-11-23");
    const ok = addUnit("A+", "RedCells", "2026-11-24");
    expect(svc.sweepExpiry(TODAY)).toBe(1);
    expect(old.status).toBe("Expired");
    expect(ok.status).toBe("Available");
  });
  it("TC29 expiringSoon returns units expiring within 3 days, soonest first", () => {
    const b = addUnit("A+", "RedCells", "2026-11-27");
    const a = addUnit("B+", "RedCells", "2026-11-25");
    addUnit("O+", "RedCells", "2026-12-30");
    expect(svc.expiringSoon(TODAY).map((u) => u.id)).toEqual([a.id, b.id]);
  });
  it("TC30 stock summary counts only Available, non-expired units per group", () => {
    addUnit("A+", "RedCells", "2027-01-01");
    addUnit("A+", "RedCells", "2027-01-01", "Reserved");
    addUnit("A+", "RedCells", "2026-11-01");
    expect(svc.stockSummary(TODAY)["A+"]).toBe(1);
  });
});

describe("Persistence and seed data", () => {
  it("TC31 database survives a JSON round trip with behaviour intact", () => {
    const seeded = seedDatabase(TODAY);
    const copy = Database.fromJSON(JSON.parse(JSON.stringify(seeded)));
    expect(copy.units).toHaveLength(seeded.units.length);
    expect(copy.donors[0]).toBeInstanceOf(Donor);
    expect(() => copy.units[0].transitionTo("Collected")).toThrow(); // methods still work
  });
});
