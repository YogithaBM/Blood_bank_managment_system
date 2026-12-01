import { ALL, run } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return run(req, ALL, ({ db }) => {
    const today = todayISO();
    const svc = new InventoryService(db);
    svc.sweepExpiry(today);
    const byStatus: Record<string, number> = {};
    db.units.forEach((u) => (byStatus[u.status] = (byStatus[u.status] ?? 0) + 1));
    return {
      today,
      stock: svc.stockSummary(today),
      expiringSoon: svc.expiringSoon(today),
      byStatus,
      pendingRequests: svc.pendingQueue().length,
      donors: db.donors.length,
    };
  });
}
