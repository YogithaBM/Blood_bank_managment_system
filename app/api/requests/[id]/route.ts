import { run } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { BloodBankError } from "@/lib/models";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

// body.action: "approve" | "fulfil" | "reject"
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({ action: "" }));
  return run(req, ["Staff"], ({ db }) => {
    const svc = new InventoryService(db);
    if (body.action === "approve") return svc.approveRequest(params.id, todayISO());
    if (body.action === "fulfil") return svc.fulfilRequest(params.id);
    if (body.action === "reject") return svc.rejectRequest(params.id, body.reason ?? "");
    throw new BloodBankError("Unknown action");
  });
}
