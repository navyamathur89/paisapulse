/**
 * Everything the dashboard shows, computed in the browser from categorised transactions.
 * Pure functions, so the numbers are easy to test. Same rules as the Streamlit prototype:
 * money in is never spending, average per day divides by the days the view covers, and
 * weeks run Monday to Sunday.
 */
import { isoToDate } from "./money";
import { SMALL_PEOPLE, type Txn } from "./types";

export const ALL = "all";
export type MonthKey = string; // "YYYY-MM" or ALL

const DAY_MS = 86_400_000;

export const monthOf = (t: Pick<Txn, "date">) => t.date.slice(0, 7);

/** Months in the data, latest first. */
export function monthsIn(txns: Txn[]): string[] {
  return [...new Set(txns.map(monthOf))].sort().reverse();
}

export function inView(txns: Txn[], month: MonthKey): Txn[] {
  return month === ALL ? txns : txns.filter((t) => monthOf(t) === month);
}

export const spending = (txns: Txn[]) => txns.filter((t) => t.direction === "debit");

function dateRange(txns: Txn[]): { from: Date; to: Date } | null {
  if (!txns.length) return null;
  let min = txns[0].date;
  let max = txns[0].date;
  for (const t of txns) {
    if (t.date < min) min = t.date;
    if (t.date > max) max = t.date;
  }
  return { from: isoToDate(min), to: isoToDate(max) };
}

const sum = (xs: Txn[]) => xs.reduce((a, t) => a + t.amount, 0);

export type CategoryRow = { category: string; amount: number; share: number; count: number };

export function byCategory(view: Txn[]): CategoryRow[] {
  const spend = spending(view);
  const total = sum(spend);
  const map = new Map<string, { amount: number; count: number }>();
  for (const t of spend) {
    const row = map.get(t.category) ?? { amount: 0, count: 0 };
    row.amount += t.amount;
    row.count += 1;
    map.set(t.category, row);
  }
  return [...map.entries()]
    .map(([category, r]) => ({ category, amount: r.amount, count: r.count, share: total ? r.amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export type Headline = {
  totalSpent: number;
  payments: number;
  avgPerDay: number;
  days: number;
  biggest: CategoryRow | null;
};

export function headline(view: Txn[]): Headline {
  const spend = spending(view);
  const range = dateRange(view);
  const days = range ? Math.max(1, Math.round((range.to.getTime() - range.from.getTime()) / DAY_MS) + 1) : 1;
  const totalSpent = sum(spend);
  return {
    totalSpent,
    payments: spend.length,
    avgPerDay: totalSpent / days,
    days,
    biggest: byCategory(view)[0] ?? null,
  };
}

/** Payments of ₹150 or less to people's names (the categoriser's own rule). */
export function smallPayments(view: Txn[]): { count: number; total: number } {
  const xs = spending(view).filter((t) => t.category === SMALL_PEOPLE);
  return { count: xs.length, total: sum(xs) };
}

export type MerchantRow = { merchant: string; name: string; amount: number; count: number; category: string };

export function topMerchants(view: Txn[], n = 10): MerchantRow[] {
  const map = new Map<string, MerchantRow>();
  for (const t of spending(view)) {
    const row = map.get(t.merchant) ?? { merchant: t.merchant, name: t.payee, amount: 0, count: 0, category: t.category };
    row.amount += t.amount;
    row.count += 1;
    map.set(t.merchant, row);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, n);
}

export type WeekRow = { start: Date; end: Date; from: Date; to: Date; amount: number; partial: boolean };

/**
 * Spending per Monday-to-Sunday week across the view's dates. `from`/`to` are the days the
 * data actually covers inside that week; a week is partial when they don't fill all 7 days.
 */
export function weekly(view: Txn[]): WeekRow[] {
  const range = dateRange(view);
  if (!range) return [];
  const mondayOf = (d: Date) => new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY_MS);
  const weeks: WeekRow[] = [];
  for (let s = mondayOf(range.from); s <= range.to; s = new Date(s.getTime() + 7 * DAY_MS)) {
    const e = new Date(s.getTime() + 6 * DAY_MS);
    const from = s < range.from ? range.from : s;
    const to = e > range.to ? range.to : e;
    weeks.push({ start: s, end: e, from, to, amount: 0, partial: from > s || to < e });
  }
  for (const t of spending(view)) {
    const d = isoToDate(t.date);
    const w = weeks[Math.floor((d.getTime() - weeks[0].start.getTime()) / (7 * DAY_MS))];
    if (w) w.amount += t.amount;
  }
  return weeks;
}

export function moneyIn(view: Txn[]): { count: number; total: number } {
  const xs = view.filter((t) => t.direction === "credit");
  return { count: xs.length, total: sum(xs) };
}
