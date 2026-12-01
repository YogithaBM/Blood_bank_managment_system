import { run } from "@/lib/api";
import { BloodBankError } from "@/lib/models";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

// body.action: "test" (start testing) | "pass" | "fail"
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { action } = await req.json().catch(() => ({ action: "" }));
  return run(req, ["Staff"], ({ db }) => {
    const svc = new InventoryService(db);
    if (action === "test") return svc.startTesting(params.id);
    if (action === "pass") return svc.finishTesting(params.id, true);
    if (action === "fail") return svc.finishTesting(params.id, false);
    throw new BloodBankError("Unknown action");
  });
}
