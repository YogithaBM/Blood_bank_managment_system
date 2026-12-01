// Demo data (all names and numbers are fictional) so the app is usable on first run.
import { addDays } from "./dates";
import { Database } from "./database";
import {
  Admin, BloodGroup, BloodRequest, BloodUnit, Component, Donation, Donor, Hospital,
  SHELF_LIFE_DAYS, Staff, UnitStatus,
} from "./models";

export function seedDatabase(today: string): Database {
  const db = new Database();

  db.staff.push(new Staff("S-001", "Ravi Kumar", "EMP-1042"));
  db.admins.push(new Admin("A-001", "Dr. Meera Iyer"));
  db.hospitals.push(
    new Hospital("H-001", "City General Hospital", "Bengaluru"),
    new Hospital("H-002", "Lakeview Medical Centre", "Bengaluru")
  );

  const donorRows: [string, BloodGroup, number, number, string | null][] = [
    ["Aarav Mehta", "O+", 24, 68, addDays(today, -120)],
    ["Diya Nair", "A+", 29, 58, addDays(today, -200)],
    ["Rohan Shetty", "B+", 33, 74, addDays(today, -30)], // not eligible yet
    ["Ananya Rao", "O-", 26, 55, null],
    ["Karthik Gowda", "AB+", 41, 80, addDays(today, -95)],
    ["Sneha Pillai", "A-", 22, 52, addDays(today, -400)],
  ];
  donorRows.forEach(([n, g, a, w, last], i) =>
    db.donors.push(new Donor(db.nextId("D"), n, g, a, w, `90000000${10 + i}`, last))
  );

  // [group, component, age of unit in days, status]
  const unitRows: [BloodGroup, Component, number, UnitStatus][] = [
    ["O+", "RedCells", 4, "Available"],
    ["O+", "RedCells", 8, "Available"],
    ["O+", "RedCells", 14, "Available"],
    ["O+", "RedCells", 20, "Available"],
    ["O+", "RedCells", 25, "Available"],
    ["O+", "RedCells", 29, "Available"],
    ["O+", "RedCells", 32, "Available"],
    ["O+", "RedCells", 35, "Available"],
    ["O+", "RedCells", 37, "Available"],
    ["O+", "WholeBlood", 10, "Available"],
    ["O+", "Platelets", 2, "Available"],
    ["O+", "Plasma", 45, "Available"],
    ["A+", "RedCells", 3, "Available"],
    ["A+", "RedCells", 9, "Available"],
    ["A+", "RedCells", 16, "Available"],
    ["A+", "RedCells", 22, "Available"],
    ["A+", "RedCells", 27, "Available"],
    ["A+", "RedCells", 31, "Available"],
    ["A+", "RedCells", 34, "Available"],
    ["A+", "RedCells", 36, "Available"],
    ["A+", "WholeBlood", 15, "Available"],
    ["B+", "RedCells", 5, "Available"],
    ["B+", "RedCells", 12, "Available"],
    ["B+", "RedCells", 19, "Available"],
    ["B+", "RedCells", 24, "Available"],
    ["B+", "RedCells", 30, "Available"],
    ["B+", "WholeBlood", 29, "Available"],
    ["B+", "Platelets", 3, "Available"],
    ["AB+", "RedCells", 6, "Available"],
    ["AB+", "RedCells", 13, "Available"],
    ["AB+", "RedCells", 18, "Available"],
    ["AB+", "RedCells", 26, "Available"],
    ["AB+", "RedCells", 33, "Available"],
    ["AB+", "WholeBlood", 21, "Available"],
    ["O-", "RedCells", 7, "Available"],
    ["O-", "RedCells", 17, "Available"],
    ["O-", "RedCells", 29, "Available"],
    ["A-", "RedCells", 11, "Available"],
    ["A-", "RedCells", 24, "Available"],
    ["AB-", "RedCells", 20, "Available"],
    ["O+", "RedCells", 2, "Testing"],
    ["A+", "RedCells", 1, "Testing"],
    ["B-", "RedCells", 0, "Collected"],
  ];
  unitRows.forEach(([g, c, age, st], i) => {
    const donor = db.donors[i % db.donors.length];
    const collected = addDays(today, -age);
    const u = new BloodUnit(
      db.nextId("B"), g, c, donor.id, collected, addDays(collected, SHELF_LIFE_DAYS[c]), st
    );
    db.units.push(u);
    db.donations.push(new Donation(db.nextId("DN"), donor.id, u.id, collected, "S-001"));
  });

  const seq = () => (db.counters["REQSEQ"] = (db.counters["REQSEQ"] ?? 0) + 1);
  db.requests.push(
    new BloodRequest(db.nextId("R"), "H-001", "A+", "RedCells", 2, "Routine", addDays(today, -1), seq()),
    new BloodRequest(db.nextId("R"), "H-002", "B+", "RedCells", 1, "Critical", today, seq(), "Pending", [],
      "Road accident, trauma ward"),
    new BloodRequest(db.nextId("R"), "H-001", "O+", "Platelets", 1, "Urgent", today, seq())
  );
  return db;
}
