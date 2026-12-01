import { run } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

// Staff and Admin can list donors (with eligibility status).
export async function GET(req: Request) {
  return run(req, ["Staff", "Admin"], ({ db }) => {
    const today = todayISO();
    return db.donors.map((d) => ({ ...d, eligibility: d.checkEligibility(today) }));
  });
}

// Anyone who donates (or staff on their behalf) can register a donor.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return run(req, ["Donor", "Staff", "Admin"], ({ db }) => {
    const donor = new InventoryService(db).registerDonor({
      name: body.name,
      bloodGroup: body.bloodGroup,
      age: Number(body.age),
      weightKg: Number(body.weightKg),
      phone: body.phone ?? "",
    });
    return { ...donor, eligibility: donor.checkEligibility(todayISO()) };
  });
}
