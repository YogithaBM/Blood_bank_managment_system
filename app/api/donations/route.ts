import { run } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

// Staff record a donation; eligibility is enforced by the service.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return run(req, ["Staff"], ({ db, userId }) =>
    new InventoryService(db).recordDonation(body.donorId, body.component, userId || "S-001", todayISO())
  );
}
