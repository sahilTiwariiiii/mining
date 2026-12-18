import { useEffect, useState } from "react";

export type Role = "owner" | "site" | "accounts" | "compliance";

export const ROLES: Record<Role, { label: string; sections: string[] }> = {
  owner: { label: "Owner / Director", sections: ["onsite", "offsite", "reminders", "debtors", "creditors", "compliance", "approvals", "documents"] },
  site: { label: "Site In-charge", sections: ["onsite", "reminders", "approvals"] },
  accounts: { label: "Accountant", sections: ["offsite", "reminders", "debtors", "creditors", "approvals"] },
  compliance: { label: "Compliance Officer", sections: ["compliance", "reminders", "documents"] },
};

export type Session = { name: string; role: Role };

const KEY = "sag-erp-session";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
}

export function setSession(s: Session) {
  window.sessionStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession() {
  window.sessionStorage.removeItem(KEY);
}

export function useSession() {
  const [s, setS] = useState<Session | null>(null);
  useEffect(() => setS(getSession()), []);
  return s;
}
