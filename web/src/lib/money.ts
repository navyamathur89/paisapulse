const whole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,23,456 (Indian digit grouping). Pass paise for ₹36,910.23. */
export function inr(n: number, opts: { paise?: boolean } = {}): string {
  return (opts.paise ? paise : whole).format(opts.paise ? n : Math.round(n));
}

const DAY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const DAY_YEAR = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const MONTH_SHORT = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });

export const fmtDay = (d: Date) => DAY.format(d);
export const fmtDayYear = (d: Date) => DAY_YEAR.format(d);
export const fmtMonth = (ym: string) => MONTH.format(ymToDate(ym));
export const fmtMonthShort = (ym: string) => MONTH_SHORT.format(ymToDate(ym));

/** "2026-11-30" -> Date at UTC midnight (no time-zone drift). */
export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function ymToDate(ym: string): Date {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}
