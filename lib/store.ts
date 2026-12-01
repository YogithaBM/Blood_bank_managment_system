// JSON-file persistence. The file is read on each request and written after changes,
// which is plenty for a single-machine prototype.
import fs from "fs";
import path from "path";
import { Database } from "./database";
import { todayISO } from "./dates";
import { seedDatabase } from "./seed";

const FILE = process.env.BB_DB ?? path.join(process.cwd(), "data", "db.json");

export function loadDb(): Database {
  if (!fs.existsSync(FILE)) {
    const db = seedDatabase(todayISO());
    saveDb(db);
    return db;
  }
  return Database.fromJSON(JSON.parse(fs.readFileSync(FILE, "utf8")));
}

export function saveDb(db: Database): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

export function resetDb(): Database {
  const db = seedDatabase(todayISO());
  saveDb(db);
  return db;
}
