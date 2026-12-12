"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BudgetBar, StatusLabel } from "@/components/budget";
import { BottomNav, TopNav } from "@/components/nav";
import { DemoBanner, Eyebrow } from "@/components/ui";
import { budgetStatuses, LEVEL_ORDER, type BudgetStatus } from "@/lib/budgets";
import { inView, monthsIn } from "@/lib/insights";
import { fmtDay, fmtMonth, inr, isoToDate } from "@/lib/money";
import { useData } from "@/lib/store";
import { CATEGORIES, type Txn } from "@/lib/types";

function Row({
  category,
  spent,
  status,
  payments,
  index,
}: {
  category: string;
  spent: number | null;
  status?: BudgetStatus;
  payments: Txn[];
  index: number;
}) {
  const { budgets, setBudget, removeBudget } = useData();
  const [draft, setDraft] = useState(budgets[category] ? String(budgets[category]) : "");
  const [saved, setSaved] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const inputId = `limit-${index}`;
  const value = parseInt(draft.replace(/[^\d]/g, ""), 10);
  const changed = (budgets[category] ?? 0) !== (value || 0);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value || value <= 0) return;
    setBudget(category, value);
    setSaved(`Saved. ${inr(value)} a month for ${category}.`);
  }

  return (
    <li className="flex animate-rise-in flex-col gap-3 rounded-lg bg-surface p-4 md:p-5" style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{category}</h2>
        <span className="tabular text-md text-ink-2">
          {spent === null ? "" : status ? `${inr(status.spent)} of ${inr(status.limit)}` : `${inr(spent)} spent`}
        </span>
      </div>

      {status && (
        <>
          <BudgetBar s={status} delay={60 + index * 30} />
          <StatusLabel s={status} />
          <p className="text-md text-ink-2">
            {status.copy}
            {status.level === "over" && payments.length > 0 && (
              <>
                {" "}
                <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="font-semibold text-ink underline underline-offset-4">
                  {open ? "Hide them" : "Show them"}
                </button>
              </>
            )}
          </p>
          {open && (
            <ul className="flex animate-rise-in flex-col rounded-md bg-paper px-3 text-md">
              {payments.map((t) => (
                <li key={t.txn_hash} className="flex justify-between gap-3 border-b border-line-soft py-2 last:border-0">
                  <span className="truncate">
                    <span className="tabular text-ink-2">{fmtDay(isoToDate(t.date))}</span> · {t.payee}
                  </span>
                  <b className="tabular">{inr(t.amount)}</b>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <form onSubmit={save} className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={inputId} className="text-sm font-semibold">
            Monthly limit
          </label>
          <div className="flex h-12 items-center gap-1 rounded-sm border-[1.5px] border-ink-2 bg-surface px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
            <span aria-hidden>₹</span>
            <input
              id={inputId}
              inputMode="numeric"
              autoComplete="off"
              placeholder="No limit"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value.replace(/[^\d]/g, ""));
                setSaved(null);
              }}
              size={1} className="tabular w-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-2"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={!value || !changed}
          className="h-12 rounded-md bg-ink px-4 font-semibold text-on-ink transition-transform duration-120 active:scale-[0.97] disabled:bg-sunk disabled:text-ink-2 flex-none"
        >
          Save
        </button>
        {budgets[category] !== undefined && (
          <button
            type="button"
            onClick={() => {
              removeBudget(category);
              setDraft("");
              setSaved(`Removed the ${category} budget.`);
            }}
            className="h-12 flex-none rounded-md border-[1.5px] border-line bg-surface px-3.5 font-semibold transition-colors duration-200 hover:border-ink"
          >
            Remove
          </button>
        )}
      </form>
      <p role="status" className="min-h-0 text-sm text-ink-2 empty:hidden">
        {saved}
      </p>
    </li>
  );
}

export default function BudgetsPage() {
  const { data, budgets, signedIn } = useData();
  const txns = useMemo(() => data?.transactions ?? [], [data]);
  const month = monthsIn(txns)[0] ?? null;
  const monthTxns = useMemo(() => (month ? inView(txns, month) : []), [txns, month]);
  const statuses = useMemo(() => (month ? budgetStatuses(monthTxns, month, budgets) : []), [monthTxns, month, budgets]);

  const rows = useMemo(() => {
    const spentBy = new Map<string, number>();
    for (const t of monthTxns) if (t.direction === "debit") spentBy.set(t.category, (spentBy.get(t.category) ?? 0) + t.amount);
    const byCat = new Map(statuses.map((s) => [s.category, s]));
    return [...CATEGORIES]
      .map((c) => ({ category: c, spent: month ? (spentBy.get(c) ?? 0) : null, status: byCat.get(c) }))
      .sort((a, b) => {
        if (a.status && b.status) return LEVEL_ORDER[a.status.level] - LEVEL_ORDER[b.status.level] || b.status.ratio - a.status.ratio;
        if (a.status || b.status) return a.status ? -1 : 1;
        return (b.spent ?? 0) - (a.spent ?? 0);
      });
    // Order is fixed per render; categories with budgets come first, most urgent on top.
  }, [monthTxns, statuses, month]);

  return (
    <div className="min-h-dvh pb-28 md:pb-16">
      {data?.mode === "demo" && <DemoBanner />}
      <div className="mx-auto flex max-w-page flex-col gap-5 px-5 md:px-12">
        <TopNav />
        <div className="flex animate-rise-in flex-col gap-1.5 pt-4 md:pt-0">
          <Eyebrow>{month ? fmtMonth(month) : "Monthly limits"}</Eyebrow>
          <h1 className="font-display text-4xl font-bold tracking-[-0.02em] md:text-5xl">Budgets</h1>
          <p className="max-w-prose text-md text-ink-2">
            Set a monthly limit and we&apos;ll give you a heads-up at 80%, when you go over, and when you&apos;re on pace to.
          </p>
        </div>
        {!data && (
          <p className="rounded-lg bg-sunk p-4 text-md">
            You can set limits now. To see how you&apos;re doing against them,{" "}
            <Link href="/upload" className="font-semibold underline underline-offset-4">
              upload a statement
            </Link>{" "}
            or{" "}
            <Link href="/demo" className="font-semibold underline underline-offset-4">
              try the sample data
            </Link>
            .
          </p>
        )}
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {rows.map((r, i) => (
            <Row
              key={r.category}
              index={i}
              category={r.category}
              spent={r.spent}
              status={r.status}
              payments={monthTxns.filter((t) => t.direction === "debit" && t.category === r.category).sort((a, b) => b.amount - a.amount)}
            />
          ))}
        </ul>
        <p className="text-sm text-ink-2">
          {signedIn
            ? "Saved to your account."
            : `${data?.mode === "demo" ? "Sample mode" : "Guest mode"}: budgets stay until you close this tab. Sign in to keep them.`}
        </p>
      </div>
      <BottomNav />
    </div>
  );
}
