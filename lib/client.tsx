"use client";
// Client-side helpers: the demo "persona" (who is using the app) and a fetch wrapper
// that sends it as the x-role / x-user-id headers so the API can enforce access rules.
import { createContext, useContext } from "react";
import type { Role } from "./models";

export interface Persona { key: string; role: Role; id: string; label: string }

export const PERSONAS: Persona[] = [
  { key: "donor", role: "Donor", id: "D-001", label: "Donor: Aarav Mehta" },
  { key: "hosp1", role: "Hospital", id: "H-001", label: "Hospital: City General" },
  { key: "hosp2", role: "Hospital", id: "H-002", label: "Hospital: Lakeview Medical" },
  { key: "staff", role: "Staff", id: "S-001", label: "Staff: Ravi Kumar" },
  { key: "admin", role: "Admin", id: "A-001", label: "Admin: Dr. Meera Iyer" },
];

export const PersonaContext = createContext<Persona>(PERSONAS[3]);
export const usePersona = () => useContext(PersonaContext);

export async function api<T = any>(
  persona: Persona, path: string, method: "GET" | "POST" = "GET", body?: unknown
): Promise<T> {
  const res = await fetch(path, {
    method,
    cache: "no-store",
    headers: { "Content-Type": "application/json", "x-role": persona.role, "x-user-id": persona.id },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: "/", label: "Dashboard", roles: ["Donor", "Hospital", "Staff", "Admin"] },
  { href: "/donors", label: "Donors", roles: ["Donor", "Staff", "Admin"] },
  { href: "/inventory", label: "Inventory", roles: ["Staff", "Admin"] },
  { href: "/requests", label: "Requests", roles: ["Hospital", "Staff", "Admin"] },
];
