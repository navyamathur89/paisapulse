"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { BottomNav, TopNav } from "@/components/nav";
import { CountUp, DemoBanner, Eyebrow, NoData } from "@/components/ui";
import {
  ALL,
  byCategory,
  headline,
  inView,
  monthsIn,
  moneyIn,
  smallPayments,
  topMerchants,
  weekly,
  type CategoryRow,
  type WeekRow,
} from "@/lib/insights";
import { fmtDay, fmtMonth, fmtMonthShort, inr } from "@/lib/money";
import { useData } from "@/lib/store";
import { track, trackOnce } from "@/lib/analytics";
import { BudgetAlert } from "@/components/budget";
import { budgetStatuses, LEVEL_ORDER } from "@/lib/budgets";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const compact = (n: number) => (n >= 1000 ? `₹${(n / 1000).toFixed(1)}k` : inr(n));


function MonthSwitcher({ months, value, onChange }: { months: string[]; value: string; onChange: (m: string) => void }) {
  const options = [...months.slice(0, 3).reverse().map((m) => ({ id: m, label: fmtMonthShort(m) })), { id: ALL, label: "All months" }];
  // Older months than the last three stay reachable through the select below on any screen.
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Month" className="flex rounded-pill bg-sunk p-1 text-md font-semibold">
        {options.map((o) => {
          const on = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.id)}
              className="relative h-11 rounded-pill px-4 whitespace-nowrap"
            >
              {on && (
                <motion.span
                  layoutId="month-pill"
                  className="absolute inset-0 rounded-pill bg-surface shadow-pill"
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                />
              )}
              <span className="relative">{o.label}</span>
            </button>
          );
        })}
      </div>
      {months.length > 3 && (
        <label className="flex items-center gap-2 text-md">
          <span className="sr-only">Pick any month</span>
          <select
            value={months.includes(value) ? value : ""}
            onChange={(e) => e.target.value && onChange(e.target.value)}
            className="h-11 rounded-sm border-[1.5px] border-line bg-surface px-3"
          >
            <option value="">Earlier…</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {fmtMonth(m)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function Card({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <section className={`animate-rise-in rounded-lg ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </section>
  );
}

function Categories({ rows, total }: { rows: CategoryRow[]; total: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 6);
  const max = rows[0]?.amount || 1;
  return (
    <Card className="flex flex-col gap-4 bg-surface p-5 md:p-7" delay={120}>
      <h2 className="font-display text-xl font-medium md:text-2xl">Spending by category</h2>
      <ul className="flex flex-col gap-3.5">
        {shown.map((r, i) => (
          <li key={r.category} className="flex flex-col gap-1.5 md:grid md:grid-cols-[200px_1fr_130px] md:items-center md:gap-3">
            <div className="flex justify-between text-md md:contents">
              <span>{r.category}</span>
              <span className="tabular font-semibold md:order-last md:text-right">
                {inr(r.amount)} · {pct(r.share)}
              </span>
            </div>
            <div className="h-2.5 rounded-pill bg-sunk md:h-3" aria-hidden>
              <div
                className={`h-full origin-left animate-grow-x rounded-pill ${i === 0 ? "bg-chilli" : "bg-ink"}`}
                style={{ width: `${Math.max(2, (r.amount / max) * 100)}%`, animationDelay: `${120 + i * 30}ms` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {rows.length > 6 && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          aria-expanded={all}
          className="h-11 rounded-md border-[1.5px] border-line text-md font-semibold transition-colors duration-200 hover:border-ink"
        >
          {all ? "Show fewer" : `Show all ${rows.length} categories`}
        </button>
      )}
      <p className="sr-only">Total spent {inr(total)}.</p>
    </Card>
  );
}

function weekLabel(w: WeekRow) {
  if (w.from.getTime() === w.to.getTime()) return fmtDay(w.from);
  const sameMonth = w.from.getUTCMonth() === w.to.getUTCMonth();
  return sameMonth ? `${w.from.getUTCDate()}–${fmtDay(w.to)}` : `${fmtDay(w.from)} – ${fmtDay(w.to)}`;
}

function Weekly({ weeks }: { weeks: WeekRow[] }) {
  const max = Math.max(...weeks.map((w) => w.amount), 1);
  const peak = weeks.findIndex((w) => w.amount === max);
  const hasPartial = weeks.some((w) => w.partial);
  return (
    <Card className="flex min-w-0 flex-col gap-3 bg-surface p-5 md:p-7" delay={240}>
      <h2 className="font-display text-xl font-medium md:text-2xl">Spending by week</h2>
      <div className="-mx-1 overflow-x-auto px-1">
        <ul className="flex h-44 items-end gap-2 border-b-[1.5px] border-ink pt-6 md:h-64 md:gap-3.5" style={{ minWidth: weeks.length * 44 }}>
          {weeks.map((w, i) => (
            <li key={w.start.toISOString()} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="tabular text-[11px] font-semibold md:text-xs">
                <span className="md:hidden">{compact(w.amount)}</span>
                <span className="hidden md:inline">{inr(w.amount)}</span>
              </span>
              <div
                className={`w-full origin-bottom animate-grow-y rounded-t-[10px] ${
                  w.partial
                    ? "bg-[repeating-linear-gradient(135deg,var(--color-line)_0_5px,var(--color-sunk)_5px_10px)]"
                    : i === peak
                      ? "border-[1.5px] border-b-0 border-ink bg-chilli"
                      : "bg-ink"
                }`}
                style={{ height: `${Math.max(2, (w.amount / max) * 82)}%`, animationDelay: `${240 + i * 30}ms` }}
                aria-label={`${weekLabel(w)}${w.partial ? " (part week)" : ""}: ${inr(w.amount)}`}
                role="img"
              />
            </li>
          ))}
        </ul>
        <ul className="tabular mt-2 flex gap-2 text-center text-[11px] text-ink-2 md:gap-3.5 md:text-xs" style={{ minWidth: weeks.length * 44 }} aria-hidden>
          {weeks.map((w) => (
            <li key={w.start.toISOString()} className="flex-1">
              {weekLabel(w)}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-ink-2">
        Weeks run Monday to Sunday.{hasPartial ? " Striped weeks are partial: the data starts or ends partway through them." : ""}
      </p>
    </Card>
  );
}

export default function DashboardPage() {
  const { data, budgets, syncing, syncError } = useData();
  const txns = useMemo(() => data?.transactions ?? [], [data]);
  const months = useMemo(() => monthsIn(txns), [txns]);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked && (picked === ALL || months.includes(picked)) ? picked : (months[0] ?? ALL);

  const view = useMemo(() => inView(txns, month), [txns, month]);
  const h = useMemo(() => headline(view), [view]);
  const cats = useMemo(() => byCategory(view), [view]);
  const small = useMemo(() => smallPayments(view), [view]);
  const top = useMemo(() => topMerchants(view, 10), [view]);
  const weeks = useMemo(() => weekly(view), [view]);
  const incoming = useMemo(() => moneyIn(view), [view]);
  const alerts = useMemo(
    () =>
      month === ALL
        ? []
        : budgetStatuses(view, month, budgets)
            .filter((s) => s.level !== "ok")
            .sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]),
    [view, month, budgets],
  );
  const hasBudgets = Object.keys(budgets).length > 0;

  const loadId = data?.loadId;
  const ready = !!data?.confirmed;
  const mode = data?.mode;
  useEffect(() => {
    if (!ready || !loadId || !mode) return;
    trackOnce(`insight-${loadId}`, "insight_viewed", { mode: mode === "account" ? "signed-in" : mode, months: months.length });
  }, [ready, loadId, mode, months.length]);
  useEffect(() => {
    if (!ready || !loadId) return;
    for (const a of alerts) trackOnce(`alert-${loadId}-${month}-${a.category}`, "budget_alert_shown", { level: a.level, category: a.category });
  }, [ready, loadId, month, alerts]);

  if (!data) {
    return (
      <div className="mx-auto flex max-w-prose flex-col gap-5 px-5 py-8">
        <NoData title="Nothing to show yet." />
      </div>
    );
  }
  if (!data.confirmed) {
    return (
      <div className="mx-auto flex max-w-prose flex-col gap-4 px-5 py-8">
        <h1 className="font-display text-3xl font-bold">One quick check first.</h1>
        <p className="text-md text-ink-2">Make sure we read your statement right before you trust the numbers.</p>
        <Link href="/check" className="cta inline-flex h-13 items-center justify-center rounded-md bg-chilli font-semibold">
          Check your totals
        </Link>
      </div>
    );
  }

  const rangeLabel = month === ALL ? `${fmtMonth(months.at(-1)!)} – ${fmtMonth(months[0])}` : fmtMonth(month);

  return (
    <div className="min-h-dvh pb-28 md:pb-16">
      {data.mode === "demo" && <DemoBanner />}
      <div className="mx-auto flex max-w-page flex-col gap-5 px-5 md:gap-6 md:px-12">
        <TopNav />
        <div className="flex flex-col gap-4 pt-4 md:flex-row md:items-end md:justify-between md:pt-0">
          <div className="flex animate-rise-in flex-col gap-1.5">
            <Eyebrow>
              {rangeLabel}
              {data.mode === "demo" ? " · sample" : ""}
            </Eyebrow>
            <h1 className="font-display text-4xl leading-none font-bold tracking-[-0.02em] md:text-[56px]">Here&apos;s where it went.</h1>
          </div>
          <MonthSwitcher
            months={months}
            value={month}
            onChange={(m) => {
              if (m !== month) track("month_changed", { view: m === ALL ? "all" : "single_month" });
              setPicked(m);
            }}
          />
        </div>

        {syncing && (
          <p role="status" className="text-md text-ink-2">
            Bringing in your saved months…
          </p>
        )}
        {syncError && (
          <p role="alert" className="rounded-md bg-sunk p-4 text-md">
            {syncError}
          </p>
        )}
        {view.length === 0 ? (
          <p className="rounded-lg bg-surface p-6 text-md">No payments in this month. Pick another month above.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              <Card className="flex flex-col gap-1 bg-ink p-4 text-on-ink md:p-6">
                <span className="text-sm text-on-ink-2 md:text-md">Total spent</span>
                <span className="tabular font-display text-[28px] font-bold md:text-4xl">
                  <CountUp value={h.totalSpent} format={inr} />
                </span>
              </Card>
              <Card className="flex flex-col gap-1 bg-surface p-4 md:p-6" delay={40}>
                <span className="text-sm text-ink-2 md:text-md">Payments</span>
                <span className="tabular font-display text-[28px] font-bold md:text-4xl">
                  <CountUp value={h.payments} format={(n) => Math.round(n).toLocaleString("en-IN")} />
                </span>
              </Card>
              <Card className="flex flex-col gap-1 bg-surface p-4 md:p-6" delay={80}>
                <span className="text-sm text-ink-2 md:text-md">Average per day</span>
                <span className="tabular font-display text-[28px] font-bold md:text-4xl">
                  <CountUp value={h.avgPerDay} format={inr} />
                </span>
              </Card>
              {h.biggest && (
                <Card className="flex flex-col gap-1 bg-chilli p-4 md:p-6" delay={120}>
                  <span className="text-sm md:text-md">Biggest category</span>
                  <span className="font-display text-lg leading-tight font-bold md:text-[26px]">{h.biggest.category}</span>
                  <span className="tabular text-md font-semibold">
                    {inr(h.biggest.amount)} · {pct(h.biggest.share)}
                  </span>
                </Card>
              )}
            </div>

            {alerts.length > 0 && (
              <div className="grid gap-3 md:grid-cols-2 md:gap-4">
                {alerts.map((a) => (
                  <BudgetAlert
                    key={a.category}
                    s={a}
                    action={
                      <Link href="/budgets" className="mt-1 inline-flex min-h-11 w-fit items-center font-semibold underline underline-offset-4">
                        {a.level === "over" ? "Show me" : "Open budgets"}
                      </Link>
                    }
                  />
                ))}
              </div>
            )}
            {month === ALL && hasBudgets && <p className="text-md text-ink-2">Pick a single month above to check your budgets.</p>}
            {!hasBudgets && (
              <p className="text-md text-ink-2">
                Want a heads-up before you go over?{" "}
                <Link href="/budgets" className="font-semibold text-ink underline underline-offset-4">
                  Set a monthly budget
                </Link>
                .
              </p>
            )}

            <div className="flex flex-col gap-4 md:flex-row md:items-start">
              <div className="min-w-0 md:flex-[999_1_560px]">
                <Categories rows={cats} total={h.totalSpent} />
              </div>
              <div className="flex min-w-0 flex-col gap-4 md:flex-[1_1_320px]">
                {small.count > 0 && (
                  <Card className="flex flex-col gap-2.5 border-2 border-ink bg-chilli p-5 md:p-6" delay={160}>
                    <h2 className="font-display text-xl font-bold">Small payments to people</h2>
                    <p className="tabular text-md">
                      {small.count} {small.count === 1 ? "payment" : "payments"} of ₹150 or less went to people&apos;s names,{" "}
                      {inr(small.total)} in all. Probably autos, chai and street food.
                    </p>
                    <Link href="/fix" className="inline-flex h-12 items-center justify-center rounded-md bg-ink font-semibold text-on-ink transition-transform duration-120 active:scale-[0.97]">
                      Tag the regulars
                    </Link>
                  </Card>
                )}
                <Card className="flex items-center justify-between gap-3 bg-surface p-5 md:flex-col md:items-start md:p-6" delay={200}>
                  <div className="flex flex-col gap-0.5">
                    <h2 className="text-md font-semibold">Money in</h2>
                    <span className="text-sm text-ink-2">
                      Not counted as spending · {incoming.count} {incoming.count === 1 ? "payment" : "payments"}
                    </span>
                  </div>
                  <span className="tabular font-display text-2xl font-bold whitespace-nowrap text-ok md:text-3xl">+ {inr(incoming.total)}</span>
                </Card>
              </div>
            </div>

            <div className="flex flex-col gap-4 md:flex-row md:items-start">
              <Card className="flex min-w-0 flex-col gap-3 bg-surface p-5 md:flex-1 md:p-7" delay={200}>
                <h2 className="font-display text-xl font-medium md:text-2xl">Top merchants</h2>
                <table className="w-full border-separate border-spacing-0 text-md">
                  <thead>
                    <tr className="text-left text-xs font-semibold tracking-[0.04em] text-ink-2 uppercase">
                      <th scope="col" className="border-b border-line-soft py-2 pr-2">Merchant</th>
                      <th scope="col" className="border-b border-line-soft px-2 py-2 text-right">Payments</th>
                      <th scope="col" className="border-b border-line-soft py-2 pl-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((m, i) => (
                      <tr key={m.merchant}>
                        <th scope="row" className={`max-w-0 truncate py-2.5 pr-2 text-left font-medium ${i < top.length - 1 ? "border-b border-line-soft" : ""}`}>
                          {m.name}
                        </th>
                        <td className={`tabular px-2 py-2.5 text-right ${i < top.length - 1 ? "border-b border-line-soft" : ""}`}>{m.count}</td>
                        <td className={`tabular py-2.5 pl-2 text-right font-semibold ${i < top.length - 1 ? "border-b border-line-soft" : ""}`}>{inr(m.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <div className="min-w-0 md:flex-1">
                <Weekly weeks={weeks} />
              </div>
            </div>
          </>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
