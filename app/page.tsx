"use client";
import { useCallback, useEffect, useState } from "react";
import { Badge, Card, Flash, ImageHero, ImageMessage } from "@/components/ui";
import { api, usePersona } from "@/lib/client";

const LOW_STOCK_TARGET = 10;
const LOW_STOCK_THRESHOLD = 5;
const BLOOD_CELL_COLORS = ["#B3122B", "#8C0D21", "#C4304A"] as const;

export default function Dashboard() {
  const p = usePersona();
  const [d, setD] = useState<any>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setD(await api(p, "/api/dashboard")); setMsg(null); }
    catch (e: any) { setMsg({ type: "err", text: e.message }); }
    finally { setLoading(false); }
  }, [p]);
  useEffect(() => { load(); }, [load]);

  async function reset() {
    try {
      await api(p, "/api/reset", "POST");
      setMsg({ type: "ok", text: "Demo data restored." });
      load();
    } catch (e: any) { setMsg({ type: "err", text: e.message }); }
  }

  if (!d) return <>
    <ImageHero variant="dashboard" image="/images/hero-bags.jpg" title="Dashboard" summary={loading ? "Loading..." : "Dashboard data is unavailable."} />
    <Flash msg={msg} />
  </>;
  const total = Object.values(d.stock as Record<string, number>).reduce((a, b) => a + b, 0);

  return (
    <>
      <ImageHero variant="dashboard" image="/images/hero-bags.jpg" title="Dashboard" summary={`Live stock of transfusable units (status Available, not expired) as of ${d.today}.`} />
      <Flash msg={msg} />
      {loading && <p className="muted">Loading...</p>}
      <div className="stats">
        <div className="stat"><b>{total}</b><span>Units available</span></div>
        <div className={`stat ${d.pendingRequests ? "alert" : ""}`}><b>{d.pendingRequests}</b><span>Pending requests</span></div>
        <div className={`stat ${d.expiringSoon.length ? "warn" : ""}`}><b>{d.expiringSoon.length}</b><span>Expiring within 3 days</span></div>
        <div className="stat"><b>{d.donors}</b><span>Registered donors</span></div>
      </div>

      <Card title="How blood moves">
        <div className="process-strip">
          <article className="process-card">
            <div className="process-card-image">
              <img src="/images/step-collect.jpg" alt="Gloved hand holding a blood collection syringe" width={1000} height={1500} loading="lazy" decoding="async" />
              <span className="image-overlay" aria-hidden="true" />
            </div>
            <h3>Collect</h3>
            <p>Each donation is recorded with its blood group, component, and collection date.</p>
          </article>
          <article className="process-card">
            <div className="process-card-image">
              <img src="/images/step-test-new.jpg" alt="Gloved hand holding a blood sample tube" width={6720} height={4480} loading="lazy" decoding="async" />
              <span className="image-overlay" aria-hidden="true" />
            </div>
            <h3>Test</h3>
            <p>Collected units stay in testing until staff approve them for available stock.</p>
          </article>
          <article className="process-card">
            <div className="process-card-image">
              <img src="/images/step-issue.jpg" alt="Blood bag and tube ports" width={1000} height={591} loading="lazy" decoding="async" />
              <span className="image-overlay" aria-hidden="true" />
            </div>
            <h3>Issue</h3>
            <p>Platelets expire after 5 days, so we issue the oldest unit first.</p>
          </article>
        </div>
      </Card>

      <Card title="Stock by blood group">
        <div className="stock-grid">
          {Object.entries(d.stock as Record<string, number>).map(([g, n]) => {
            const isOutOfStock = n === 0;
            const isLowStock = n > 0 && n <= LOW_STOCK_THRESHOLD;
            const status = isOutOfStock ? "out of stock" : isLowStock ? "low stock" : "normal stock";
            const filledCells = Math.min(n, LOW_STOCK_TARGET);
            const emptyCells = isOutOfStock ? LOW_STOCK_TARGET : isLowStock ? LOW_STOCK_TARGET - n : 0;
            const groupLabel = g.replace("-", " negative").replace("+", " positive");

            return (
              <div
                key={g}
                className={`stock-card ${isOutOfStock ? "stock-card-empty" : isLowStock ? "stock-card-low" : "stock-card-normal"}`}
                role="group"
                aria-label={`${groupLabel}: ${n} units, ${status}`}
              >
                <h3>{g}</h3>
                <p className="stock-count"><strong>{n}</strong> units</p>
                <div className="stock-cell-row">
                  {Array.from({ length: filledCells }, (_, index) => (
                    <svg
                      key={`filled-${index}`}
                      className="blood-cell-icon"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      focusable="false"
                      style={{ animationDelay: `${index * 35}ms` }}
                    >
                      <ellipse cx="12" cy="12" rx="9.5" ry="7.5" fill={BLOOD_CELL_COLORS[index % BLOOD_CELL_COLORS.length]} />
                      <ellipse cx="12" cy="12" rx="4.3" ry="2.8" fill="#650817" />
                      <ellipse cx="9" cy="8.5" rx="2.6" ry="1.1" fill="#FFFFFF" opacity="0.16" />
                    </svg>
                  ))}
                  {Array.from({ length: emptyCells }, (_, index) => (
                    <span key={`empty-${index}`} className="empty-blood-cell" aria-hidden="true" />
                  ))}
                  {n > LOW_STOCK_TARGET && (
                    <span className="stock-overflow">+{n - LOW_STOCK_TARGET}</span>
                  )}
                </div>
                {isLowStock ? (
                  <span className="low-stock-pill">
                    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                      <path d="M10 2.5 18 17H2L10 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                      <path d="M10 7v4.5m0 2.5h.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                    Low stock
                  </span>
                ) : (
                  <span className={`stock-status ${isOutOfStock ? "stock-status-out" : ""}`}>
                    {isOutOfStock ? "Out of stock" : "In stock"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Expiring soon (use first)">
        {d.expiringSoon.length === 0 ? (
          <ImageMessage image="/images/laboratory.jpg" alt="Blood units being checked in a laboratory">
            No units are close to expiry. Available units are currently within their safe date range.
          </ImageMessage>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Unit</th><th>Group</th><th>Component</th><th>Expires</th><th>Days left</th></tr></thead>
              <tbody>
                {d.expiringSoon.map((u: any) => (
                  <tr key={u.id}>
                    <td>{u.id}</td><td><b>{u.bloodGroup}</b></td><td>{u.component}</td><td>{u.expiresOn}</td>
                    <td className="soon">{Math.max(0, Math.round((Date.parse(u.expiresOn) - Date.parse(d.today)) / 86400000))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Units by status">
        <div className="actions">
          {Object.entries(d.byStatus as Record<string, number>).map(([s, n]) => (
            <span key={s}><Badge status={s} /> {n}</span>
          ))}
        </div>
      </Card>

      {p.role === "Admin" && (
        <Card title="Admin tools">
          <button onClick={reset}>Reset to demo data</button>
        </Card>
      )}
    </>
  );
}
