// API-level tests: role-based access control and request scoping, calling the route handlers directly.
import { beforeAll, describe, expect, it } from "vitest";
import os from "os";
import path from "path";
import fs from "fs";

let units: any, requests: any, requestById: any, dashboard: any;

const call = (handler: any, role: string | null, userId = "", init: any = {}, ctx?: any) => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (role) headers["x-role"] = role;
  if (userId) headers["x-user-id"] = userId;
  return handler(new Request("http://localhost/api", { headers, ...init }), ctx);
};

beforeAll(async () => {
  process.env.BB_DB = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bb-")), "db.json");
  units = await import("@/app/api/units/route");
  requests = await import("@/app/api/requests/route");
  requestById = await import("@/app/api/requests/[id]/route");
  dashboard = await import("@/app/api/dashboard/route");
});

describe("FR12 Role-based access control", () => {
  it("TC32 request without a role is rejected (403)", async () => {
    expect((await call(dashboard.GET, null)).status).toBe(403);
  });
  it("TC33 Donor cannot view inventory (403)", async () => {
    expect((await call(units.GET, "Donor", "D-001")).status).toBe(403);
  });
  it("TC34 Hospital cannot approve a request (403)", async () => {
    const res = await call(requestById.POST, "Hospital", "H-001",
      { method: "POST", body: JSON.stringify({ action: "approve" }) }, { params: { id: "R-001" } });
    expect(res.status).toBe(403);
  });
  it("TC35 Staff can view inventory (200)", async () => {
    expect((await call(units.GET, "Staff", "S-001")).status).toBe(200);
  });
  it("TC36 Hospital sees only its own requests", async () => {
    const res = await call(requests.GET, "Hospital", "H-001");
    const rows = await res.json();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r: any) => r.hospitalId === "H-001")).toBe(true);
  });
  it("TC37 unknown request ID returns 404; unknown action returns 400", async () => {
    const post = (id: string, action: string) => call(requestById.POST, "Staff", "S-001",
      { method: "POST", body: JSON.stringify({ action }) }, { params: { id } });
    expect((await post("R-999", "approve")).status).toBe(404);
    expect((await post("R-001", "explode")).status).toBe(400);
  });
});
