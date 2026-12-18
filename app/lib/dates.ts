export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const TODAY_DMY = "10-Dec-2026";
export const TODAY = new Date(2026, 11, 10);

export function fmtDmy(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
}

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function parseDate(s: string): Date | null {
  const dmy = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(s.trim());
  if (dmy) {
    const [, dd = "", monName = "", yyyy = ""] = dmy;
    const mon = MONTHS.findIndex((m) => m.toLowerCase() === monName.toLowerCase());
    return mon < 0 ? null : new Date(Number(yyyy), mon, Number(dd));
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return null;
}
