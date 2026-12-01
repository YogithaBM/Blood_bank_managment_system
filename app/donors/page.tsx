"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Card, Denied, Flash, ImageHero, ImageMessage } from "@/components/ui";
import { api, usePersona } from "@/lib/client";
import { BLOOD_GROUPS, COMPONENTS } from "@/lib/models";

export default function Donors() {
  const p = usePersona();
  const [donors, setDonors] = useState<any[]>([]);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [result, setResult] = useState<any>(null);
  const [comp, setComp] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const canList = p.role === "Staff" || p.role === "Admin";
  const query = search.trim().toLowerCase();
  const filteredDonors = donors.filter((d) =>
    d.name.toLowerCase().includes(query) || d.bloodGroup.toLowerCase().includes(query)
  );

  const load = useCallback(async () => {
    if (!canList) return;
    setLoading(true);
    try { setDonors(await api(p, "/api/donors")); } catch (e: any) { setMsg({ type: "err", text: e.message }); }
    finally { setLoading(false); }
  }, [p, canList]);
  useEffect(() => { load(); setResult(null); setMsg(null); }, [load]);

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const form = e.currentTarget;
    try {
      const d = await api(p, "/api/donors", "POST", Object.fromEntries(f.entries()));
      setResult(d); setMsg({ type: "ok", text: `Donor registered with ID ${d.id}.` });
      form.reset(); load();
    } catch (err: any) { setResult(null); setMsg({ type: "err", text: err.message }); }
  }

  async function donate(donorId: string) {
    try {
      const r = await api(p, "/api/donations", "POST", { donorId, component: comp[donorId] ?? "RedCells" });
      setMsg({ type: "ok", text: `Donation recorded. New unit ${r.unit.id} is now Collected (expires ${r.unit.expiresOn}).` });
      load();
    } catch (err: any) { setMsg({ type: "err", text: err.message }); }
  }

  if (p.role === "Hospital") return <>
    <ImageHero variant="donors" image="/images/banner-donors.jpg" title="Donors" summary="Register as a donor and check eligibility. Staff record donations." />
    <Denied what="Hospitals cannot access donor records." />
  </>;

  return (
    <>
      <ImageHero variant="donors" image="/images/banner-donors.jpg" title="Donors" summary="Register as a donor and check eligibility. Staff record donations." />
      <Flash msg={msg} />

      <div className="donor-registration-layout">
        <Card title="Register donor and check eligibility">
          <form className="form donor-registration-form" onSubmit={register}>
            <label>Full name<input name="name" required placeholder="e.g. Priya Sharma" /></label>
            <label>Blood group
              <select name="bloodGroup" defaultValue="O+">{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select>
            </label>
            <label>Age<input name="age" type="number" required min={1} max={120} defaultValue={25} /></label>
            <label>Weight (kg)<input name="weightKg" type="number" required min={1} defaultValue={60} /></label>
            <label>Phone<input name="phone" placeholder="optional" /></label>
            <button className="primary" type="submit">Register</button>
          </form>
          <p className="note">Rules: age 18-65, weight at least 50 kg, at least 90 days since the last donation.</p>
          {result && (
            <div className={`elig ${result.eligibility.eligible ? "ok" : "no"}`}>
              <b>{result.eligibility.eligible ? "Eligible to donate today." : "Not eligible to donate today."}</b>
              {!result.eligibility.eligible && <ul>{result.eligibility.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>}
            </div>
          )}
        </Card>
        <aside className="donor-photo-card" aria-label="Blood donation photo">
          <div className="donor-photo-frame">
            <img src="/images/banner-donors.jpg" alt="A donor's arm during blood collection" width={1800} height={1200} loading="lazy" decoding="async" />
            <span className="image-overlay" aria-hidden="true" />
          </div>
        </aside>
      </div>

      {canList && (
        <Card title={`All donors (${filteredDonors.length})`}>
          <input
            type="search"
            aria-label="Search donors by name or blood group"
            placeholder="Search name or blood group"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Name</th><th>Group</th><th>Age</th><th>Last donation</th><th>Eligibility</th>{p.role === "Staff" && <th>Record donation</th>}</tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={p.role === "Staff" ? 7 : 6} className="muted">Loading...</td></tr>
                ) : filteredDonors.map((d) => (
                  <tr key={d.id}>
                    <td>{d.id}</td><td>{d.name}</td><td><b>{d.bloodGroup}</b></td><td>{d.age}</td>
                    <td>{d.lastDonationDate ?? "never"}</td>
                    <td>
                      {d.eligibility.eligible
                        ? <span className="badge b-eligible">Eligible</span>
                        : <span className="badge b-rejected" title={d.eligibility.reasons.join("; ")}>Not eligible</span>}
                    </td>
                    {p.role === "Staff" && (
                      <td>
                        <div className="actions">
                          <select value={comp[d.id] ?? "RedCells"} onChange={(e) => setComp({ ...comp, [d.id]: e.target.value })} aria-label={`Component for ${d.name}`}>
                            {COMPONENTS.map((c) => <option key={c}>{c}</option>)}
                          </select>
                          <button className="small primary" disabled={!d.eligibility.eligible} onClick={() => donate(d.id)}>Record</button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {!loading && filteredDonors.length === 0 && (
                  <tr><td colSpan={p.role === "Staff" ? 7 : 6}>
                    <ImageMessage image="/images/healthcare.jpg" alt="Healthcare team supporting donor care">
                      {donors.length === 0 ? "No donors yet. Register the first donor to start tracking donations." : "No donors match your search. Try another name or blood group."}
                    </ImageMessage>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
