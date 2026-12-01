"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { NAV, PERSONAS, Persona, PersonaContext } from "@/lib/client";

export default function Shell({ children }: { children: ReactNode }) {
  const [persona, setPersona] = useState<Persona>(PERSONAS[3]);
  const [ready, setReady] = useState(false);
  const path = usePathname();

  useEffect(() => {
    try {
      const k = localStorage.getItem("bb_persona");
      const found = PERSONAS.find((p) => p.key === k);
      if (found) setPersona(found);
    } catch {}
    setReady(true);
  }, []);

  function choose(key: string) {
    const p = PERSONAS.find((x) => x.key === key)!;
    setPersona(p);
    try { localStorage.setItem("bb_persona", key); } catch {}
  }

  return (
    <PersonaContext.Provider value={persona}>
      <div className="site-background" aria-hidden="true">
        <img src="/images/bg-site.jpg" alt="" width={1800} height={2700} loading="lazy" decoding="async" />
      </div>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3C9 7 5.5 10.7 5.5 14a6.5 6.5 0 0 0 13 0C18.5 10.7 15 7 12 3Z" />
              </svg>
            </span>
            <span className="brand-copy">Blood<span className="brand-highlight">Bank</span><small>care in every drop</small></span>
          </div>
          <nav aria-label="Main navigation">
            {NAV.filter((n) => n.roles.includes(persona.role)).map((n) => (
              <Link key={n.href} href={n.href} className={path === n.href ? "active" : ""}>
                {n.label}
              </Link>
            ))}
          </nav>
          <label className="persona">
            Signed in as
            <select value={persona.key} onChange={(e) => choose(e.target.value)} aria-label="Switch user">
              {PERSONAS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </label>
        </div>
      </header>
      <main>{ready ? children : null}</main>
      <footer>Prototype for SDF assignment. Demo data only. Not medical advice.</footer>
    </PersonaContext.Provider>
  );
}
