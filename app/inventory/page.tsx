"use client";
import { useCallback, useEffect, useState } from "react";
import { Badge, Card, Denied, Flash, ImageHero, ImageMessage } from "@/components/ui";
import { api, usePersona } from "@/lib/client";

export default function Inventory() {
  const p = usePersona();
  const [units, setUnits] = useState<any[]>([]);
  const [filter, setFilter] = useState("All");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const allowed = p.role === "Staff" || p.role === "Admin";

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try { setUnits(await api(p, "/api/units")); } catch (e: any) { setMsg({ type: "err", text: e.message }); }
    finally { setLoading(false); }
  }, [p, allowed]);
  useEffect(() => { load(); setMsg(null); }, [load]);

  async function act(id: string, action: "test" | "pass" | "fail") {
    try {
      const u = await api(p, `/api/units/${id}`, "POST", { action });
      setMsg({ type: "ok", text: `Unit ${id} is now ${u.status}.` });
      load();
    } catch (e: any) { setMsg({ type: "err", text: e.message }); }
  }

  if (!allowed) return <>
    <ImageHero variant="inventory" image="/images/banner-inventory.jpg" title="Inventory" summary="Every blood unit and its lifecycle: Collected, Testing, Available, Reserved, Issued (or Discarded / Expired)." />
    <Denied what="Only blood bank staff and admins can view inventory." />
  </>;
  const statuses = ["All", "Collected", "Testing", "Available", "Reserved", "Issued", "Discarded", "Expired"];
  const shown = filter === "All" ? units : units.filter((u) => u.status === filter);

  return (
    <>
      <ImageHero variant="inventory" image="/images/banner-inventory.jpg" title="Inventory" summary="Every blood unit and its lifecycle: Collected, Testing, Available, Reserved, Issued (or Discarded / Expired)." />
      <Flash msg={msg} />
      <Card
        title={`Blood units (${shown.length})`}
        right={
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
            {statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
        }
      >
        <div className="table-wrap">
          <table>
            <thead><tr><th>Unit</th><th>Group</th><th>Component</th><th>Collected</th><th>Expires</th><th>Status</th>{p.role === "Staff" && <th>Action</th>}</tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={p.role === "Staff" ? 7 : 6} className="muted">Loading...</td></tr>
              ) : shown.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td><td><b>{u.bloodGroup}</b></td><td>{u.component}</td><td>{u.collectedOn}</td>
                  <td className={u.status === "Available" && u.daysToExpiry <= 3 ? "soon" : ""}>
                    {u.expiresOn}{u.status === "Available" && u.daysToExpiry <= 3 ? ` (${Math.max(u.daysToExpiry, 0)}d)` : ""}
                  </td>
                  <td><Badge status={u.status} /></td>
                  {p.role === "Staff" && (
                    <td>
                      <div className="actions">
                        {u.status === "Collected" && <button className="small" onClick={() => act(u.id, "test")}>Start testing</button>}
                        {u.status === "Testing" && <>
                          <button className="small primary" onClick={() => act(u.id, "pass")}>Pass</button>
                          <button className="small danger" onClick={() => act(u.id, "fail")}>Fail</button>
                        </>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!loading && shown.length === 0 && (
                <tr><td colSpan={p.role === "Staff" ? 7 : 6}>
                  <ImageMessage image="/images/laboratory.jpg" alt="Blood units being checked in a laboratory">
                    {units.length === 0 ? "No blood units yet. Record a donation to add the first unit." : "No units match this status. Choose another filter to continue."}
                  </ImageMessage>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
