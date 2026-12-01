// Domain model. These classes map one-to-one onto the UML Class Diagram.
import { daysBetween } from "./dates";

export type BloodGroup = "O-" | "O+" | "A-" | "A+" | "B-" | "B+" | "AB-" | "AB+";
export type Component = "WholeBlood" | "RedCells" | "Platelets" | "Plasma";
export type UnitStatus =
  | "Collected" | "Testing" | "Available" | "Reserved" | "Issued" | "Discarded" | "Expired";
export type RequestStatus = "Pending" | "Approved" | "Fulfilled" | "Rejected";
export type Urgency = "Critical" | "Urgent" | "Routine";
export type Role = "Donor" | "Hospital" | "Staff" | "Admin";

export const BLOOD_GROUPS: BloodGroup[] = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
export const COMPONENTS: Component[] = ["WholeBlood", "RedCells", "Platelets", "Plasma"];
export const URGENCIES: Urgency[] = ["Critical", "Urgent", "Routine"];

/** Shelf life in days per component (typical values used in blood banking). */
export const SHELF_LIFE_DAYS: Record<Component, number> = {
  WholeBlood: 35,
  RedCells: 42,
  Platelets: 5,
  Plasma: 365,
};

/** Donor eligibility rules (simplified; see report for references). */
export const RULES = { minAge: 18, maxAge: 65, minWeightKg: 50, minGapDays: 90 };

export class BloodBankError extends Error {
  constructor(message: string, public status: number = 400) {
    super(message);
  }
}

// ---------------------------------------------------------------- State machines
export const UNIT_TRANSITIONS: Record<UnitStatus, UnitStatus[]> = {
  Collected: ["Testing"],
  Testing: ["Available", "Discarded"],
  Available: ["Reserved", "Expired"],
  Reserved: ["Issued", "Available"],
  Issued: [],
  Discarded: [],
  Expired: [],
};

export const REQUEST_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  Pending: ["Approved", "Rejected"],
  Approved: ["Fulfilled", "Rejected"],
  Fulfilled: [],
  Rejected: [],
};

// ---------------------------------------------------------------- Users (inheritance)
export abstract class User {
  constructor(public id: string, public name: string, public readonly role: Role) {}
}

export class Donor extends User {
  constructor(
    id: string,
    name: string,
    public bloodGroup: BloodGroup,
    public age: number,
    public weightKg: number,
    public phone: string,
    public lastDonationDate: string | null = null
  ) {
    super(id, name, "Donor");
  }

  /** Returns whether this donor may donate today, with every reason if not. */
  checkEligibility(today: string): { eligible: boolean; reasons: string[] } {
    const reasons: string[] = [];
    if (this.age < RULES.minAge || this.age > RULES.maxAge)
      reasons.push(`Age must be between ${RULES.minAge} and ${RULES.maxAge}`);
    if (this.weightKg < RULES.minWeightKg)
      reasons.push(`Weight must be at least ${RULES.minWeightKg} kg`);
    if (this.lastDonationDate) {
      const gap = daysBetween(this.lastDonationDate, today);
      if (gap < RULES.minGapDays)
        reasons.push(
          `Last donation was ${gap} days ago; wait at least ${RULES.minGapDays} days`
        );
    }
    return { eligible: reasons.length === 0, reasons };
  }
}

export class Staff extends User {
  constructor(id: string, name: string, public employeeNo: string) {
    super(id, name, "Staff");
  }
}

export class Admin extends User {
  constructor(id: string, name: string) {
    super(id, name, "Admin");
  }
}

export class Hospital extends User {
  constructor(id: string, name: string, public city: string) {
    super(id, name, "Hospital");
  }
}

// ---------------------------------------------------------------- Core entities
export class BloodUnit {
  constructor(
    public id: string,
    public bloodGroup: BloodGroup,
    public component: Component,
    public donorId: string,
    public collectedOn: string,
    public expiresOn: string,
    public status: UnitStatus = "Collected"
  ) {}

  transitionTo(next: UnitStatus): void {
    if (!UNIT_TRANSITIONS[this.status].includes(next))
      throw new BloodBankError(`Illegal unit transition: ${this.status} -> ${next}`, 409);
    this.status = next;
  }

  daysToExpiry(today: string): number {
    return daysBetween(today, this.expiresOn);
  }
}

export class Donation {
  constructor(
    public id: string,
    public donorId: string,
    public unitId: string,
    public date: string,
    public recordedBy: string
  ) {}
}

export class BloodRequest {
  constructor(
    public id: string,
    public hospitalId: string,
    public bloodGroup: BloodGroup,
    public component: Component,
    public unitsRequired: number,
    public urgency: Urgency,
    public createdOn: string,
    public seq: number,
    public status: RequestStatus = "Pending",
    public reservedUnitIds: string[] = [],
    public note: string = ""
  ) {}

  transitionTo(next: RequestStatus): void {
    if (!REQUEST_TRANSITIONS[this.status].includes(next))
      throw new BloodBankError(`Illegal request transition: ${this.status} -> ${next}`, 409);
    this.status = next;
  }
}
