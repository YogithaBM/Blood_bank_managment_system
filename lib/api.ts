// Shared helper for API routes: role-based access control + error handling.
import { NextResponse } from "next/server";
import { Database } from "./database";
import { BloodBankError, Role } from "./models";
import { loadDb, saveDb } from "./store";

export interface Ctx {
  role: Role;
  userId: string;
  db: Database;
}

/**
 * Runs `fn` for the caller. The caller's role comes from the `x-role` header
 * (the UI's role switcher sets it). Roles outside `allowed` get 403.
 */
export async function run(
  req: Request,
  allowed: Role[],
  fn: (ctx: Ctx) => unknown | Promise<unknown>
) {
  try {
    const role = req.headers.get("x-role") as Role | null;
    const userId = req.headers.get("x-user-id") ?? "";
    if (!role || !allowed.includes(role))
      throw new BloodBankError(`Role "${role ?? "none"}" is not allowed to do this`, 403);
    const db = loadDb();
    const result = await fn({ role, userId, db });
    saveDb(db);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof BloodBankError)
      return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export const ALL: Role[] = ["Donor", "Hospital", "Staff", "Admin"];
