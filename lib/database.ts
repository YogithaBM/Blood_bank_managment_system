// In-memory database that is saved to / loaded from a JSON file by store.ts.
import {
  Admin, BloodRequest, BloodUnit, Donation, Donor, Hospital, Staff,
} from "./models";

function hydrate<T>(proto: object, raw: unknown): T {
  return Object.assign(Object.create(proto), raw) as T;
}

export class Database {
  donors: Donor[] = [];
  hospitals: Hospital[] = [];
  staff: Staff[] = [];
  admins: Admin[] = [];
  units: BloodUnit[] = [];
  donations: Donation[] = [];
  requests: BloodRequest[] = [];
  counters: Record<string, number> = {};

  nextId(prefix: string): string {
    const n = (this.counters[prefix] ?? 0) + 1;
    this.counters[prefix] = n;
    return `${prefix}-${String(n).padStart(3, "0")}`;
  }

  static fromJSON(raw: any): Database {
    const db = new Database();
    db.donors = (raw.donors ?? []).map((r: unknown) => hydrate<Donor>(Donor.prototype, r));
    db.hospitals = (raw.hospitals ?? []).map((r: unknown) => hydrate<Hospital>(Hospital.prototype, r));
    db.staff = (raw.staff ?? []).map((r: unknown) => hydrate<Staff>(Staff.prototype, r));
    db.admins = (raw.admins ?? []).map((r: unknown) => hydrate<Admin>(Admin.prototype, r));
    db.units = (raw.units ?? []).map((r: unknown) => hydrate<BloodUnit>(BloodUnit.prototype, r));
    db.donations = (raw.donations ?? []).map((r: unknown) => hydrate<Donation>(Donation.prototype, r));
    db.requests = (raw.requests ?? []).map((r: unknown) => hydrate<BloodRequest>(BloodRequest.prototype, r));
    db.counters = raw.counters ?? {};
    return db;
  }
}
