import { run } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return run(req, ["Staff", "Admin"], ({ db }) => {
    const today = todayISO();
    new InventoryService(db).sweepExpiry(today);
    return db.units
      .map((u) => ({ ...u, daysToExpiry: u.daysToExpiry(today) }))
      .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
  });
}
