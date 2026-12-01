import { ALL, run } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return run(req, ALL, ({ db }) => ({
    hospitals: db.hospitals, donors: db.donors.map((d) => ({ id: d.id, name: d.name })),
    staff: db.staff, admins: db.admins,
  }));
}
