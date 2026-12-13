/**
 * Budget states, as the PRD defines them (F5):
 * on track (< 80%), getting close (80–99%), over (100%+), and on pace to go over (the data
 * stops before the month ends and spending so far, projected to month end, is above the limit).
 */
import { inr, fmtDay, isoToDate, fmtMonth } from "./money";
import type { Txn } from "./types";

export type BudgetLevel = "ok" | "warn" | "over" | "pace";

export type BudgetStatus = {
  category: string;
  limit: number;
  spent: number;
  ratio: number;
  projected: number;
  level: BudgetLevel;
  label: string;
  copy: string;
};

export const WARN_AT = 0.8;

export function budgetStatuses(monthTxns: Txn[], month: string, budgets: Record<string, number>): BudgetStatus[] {
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lastIso = monthTxns.reduce((max, t) => (t.date > max ? t.date : max), "");
  const lastDay = lastIso ? isoToDate(lastIso).getUTCDate() : daysInMonth;
  const partial = lastDay < daysInMonth;

  return Object.entries(budgets).map(([category, limit]) => {
    const spent = monthTxns.filter((t) => t.direction === "debit" && t.category === category).reduce((a, t) => a + t.amount, 0);
    const ratio = limit > 0 ? spent / limit : 0;
    const projected = partial && lastDay ? (spent / lastDay) * daysInMonth : spent;
    let level: BudgetLevel = "ok";
    if (ratio >= 1) level = "over";
    else if (ratio >= WARN_AT) level = "warn";
    else if (partial && projected > limit) level = "pace";

    const copy = {
      over: `${category} is ${inr(spent - limit)} over your ${inr(limit)} budget. Want to see which payments?`,
      warn: `${inr(limit - spent)} left for ${fmtMonth(month)}. A slower week gets you there.`,
      pace: `Your statement stops on ${fmtDay(isoToDate(lastIso))}. At this pace you'd reach about ${inr(projected)} by the end of the month.`,
      ok: `Plenty of room: ${inr(limit - spent)} left.`,
    }[level];
    const label = { over: "Over budget", warn: "Getting close", pace: "On pace to go over", ok: "On track" }[level];
    return { category, limit, spent, ratio, projected, level, label, copy };
  });
}

/** Order for alerts: most urgent first. */
export const LEVEL_ORDER: Record<BudgetLevel, number> = { over: 0, warn: 1, pace: 2, ok: 3 };
