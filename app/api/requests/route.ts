import { ALL, run } from "@/lib/api";
import { todayISO } from "@/lib/dates";
import { InventoryService } from "@/lib/inventory";

export const dynamic = "force-dynamic";

const RANK = { Critical: 0, Urgent: 1, Routine: 2 } as const;

// Hospitals see only their own requests; Staff and Admin see all.
export async function GET(req: Request) {
  return run(req, ["Hospital", "Staff", "Admin"], ({ db, role, userId }) => {
    const today = todayISO();
    const svc = new InventoryService(db);
    return db.requests
      .filter((r) => role !== "Hospital" || r.hospitalId === userId)
      .map((r) => ({
        ...r,
        hospitalName: db.hospitals.find((h) => h.id === r.hospitalId)?.name ?? r.hospitalId,
        // preview of the units that would be reserved (only useful while Pending)
        availableMatches: r.status === "Pending" ? svc.findMatches(r, today).length : undefined,
      }))
      .sort((a, b) => {
        const open = (s: string) => (s === "Pending" ? 0 : s === "Approved" ? 1 : 2);
        return open(a.status) - open(b.status) || RANK[a.urgency] - RANK[b.urgency] || a.seq - b.seq;
      });
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return run(req, ["Hospital"], ({ db, userId }) =>
    new InventoryService(db).createRequest(
      {
        hospitalId: userId,
        bloodGroup: body.bloodGroup,
        component: body.component,
        unitsRequired: Number(body.unitsRequired),
        urgency: body.urgency,
        note: body.note,
      },
      todayISO()
    )
  );
}
