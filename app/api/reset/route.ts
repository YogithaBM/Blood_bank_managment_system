import { NextResponse } from "next/server";
import { BloodBankError } from "@/lib/models";
import { resetDb } from "@/lib/store";

export const dynamic = "force-dynamic";

// Admin only: restore the demo data.
export async function POST(req: Request) {
  if (req.headers.get("x-role") !== "Admin")
    return NextResponse.json({ error: new BloodBankError("Only Admin can reset data", 403).message }, { status: 403 });
  resetDb();
  return NextResponse.json({ ok: true });
}
