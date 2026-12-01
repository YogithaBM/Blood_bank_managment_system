"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Badge, Card, Denied, Flash, ImageHero, ImageMessage } from "@/components/ui";
import { api, usePersona } from "@/lib/client";
import { BLOOD_GROUPS, COMPONENTS, URGENCIES } from "@/lib/models";

export default function Requests() {
  const p = usePersona();
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await api(p, "/api/requests")); } catch (e: any) { setMsg({ type: "err", text: e.message }); }
    finally { setLoading(false); }
  }, [p]);
  useEffect(() => { load(); setMsg(null); }, [load]);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());
    try {
      const r = await api(p, "/api/requests", "POST", body);
      setMsg({ type: "ok", text: `Request ${r.id} submitted (${r.urgency}).` });
      form.reset(); load();
    } catch (err: any) { setMsg({ type: "err", text: err.message }); }
  }

  async function act(id: string, action: "approve" | "fulfil" | "reject") {
    if (action === "reject" && !window.confirm(`Are you sure you want to reject request ${id}?`)) return;
    try {
      const r = await api(p, `/api/requests/${id}`, "POST", {
        action, reason: action === "reject" ? "Rejected by staff" : undefined,
      });
      const text =
        action === "approve" ? `Request ${id} approved. Reserved: ${r.reservedUnitIds.join(", ")} (earliest-expiry first).`
        : action === "fulfil" ? `Request ${id} fulfilled. Units issued.`
        : `Request ${id} rejected.`;
      setMsg({ type: "ok", text }); load();
    } catch (err: any) { setMsg({ type: "err", text: err.message }); }
  }

  if (p.role === "Donor")
    return <>
      <ImageHero variant="requests" image="/images/hospital.jpg" title="Blood requests" summary="The right blood. Right on time. Connecting hospitals with lifesaving care." />
      <Denied what="Donors cannot view blood requests." />
    </>;

  return (
    <>
      <ImageHero
        variant="requests"
        image="/images/hospital.jpg"
        title="Blood requests"
        summary={p.role === "Hospital" ? "Raise a request and track its status." : "Pending requests are ordered by urgency, then by time received."}
      />
      <Flash msg={msg} />

      {p.role === "Hospital" && (
        <Card title="New request">
          <form className="form" onSubmit={create}>
            <label>Blood group
              <select name="bloodGroup" defaultValue="A+">{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select>
            </label>
            <label>Component
              <select name="component" defaultValue="RedCells">{COMPONENTS.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label>Units (1-10)<input name="unitsRequired" type="number" min={1} max={10} defaultValue={1} required /></label>
            <label>Urgency
              <select name="urgency" defaultValue="Routine">{URGENCIES.map((u) => <option key={u}>{u}</option>)}</select>
            </label>
            <label className="span">Note (optional)<input name="note" placeholder="e.g. surgery at 4 pm" /></label>
            <button className="primary" type="submit">Submit request</button>
          </form>
        </Card>
      )}

      <Card title={p.role === "Hospital" ? "My requests" : `All requests (${rows.length})`}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th>{p.role !== "Hospital" && <th>Hospital</th>}<th>Need</th><th>Urgency</th><th>Status</th><th>Reserved units</th>{p.role === "Staff" && <th>Action</th>}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={p.role === "Staff" ? 7 : p.role === "Hospital" ? 5 : 6} className="muted">Loading...</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  {p.role !== "Hospital" && <td>{r.hospitalName}</td>}
                  <td>{r.unitsRequired} × <b>{r.bloodGroup}</b> {r.component}
                    {r.note && <div className="note">{r.note}</div>}
                    {r.availableMatches !== undefined && p.role !== "Hospital" && <div className="note">{r.availableMatches} matching unit(s) in stock</div>}
                  </td>
                  <td><Badge status={r.urgency} /></td>
                  <td><Badge status={r.status} /></td>
                  <td>{r.reservedUnitIds.length ? r.reservedUnitIds.join(", ") : "-"}</td>
                  {p.role === "Staff" && (
                    <td>
                      <div className="actions">
                        {r.status === "Pending" && <button className="small primary" onClick={() => act(r.id, "approve")}>Approve</button>}
                        {r.status === "Approved" && <button className="small primary" onClick={() => act(r.id, "fulfil")}>Issue units</button>}
                        {(r.status === "Pending" || r.status === "Approved") && <button className="small danger" onClick={() => act(r.id, "reject")}>Reject</button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={p.role === "Staff" ? 7 : p.role === "Hospital" ? 5 : 6}>
                  <ImageMessage image="/images/hospital.jpg" alt="Hospital setting prepared for patient care">
                    {p.role === "Hospital" ? "No requests yet. Submit a request and it will appear here." : "No requests yet. New hospital requests will appear here."}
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
