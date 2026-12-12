"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BottomNav, TopNav } from "@/components/nav";
import { DemoBanner, Eyebrow, NoData } from "@/components/ui";
import { inr } from "@/lib/money";
import { useData } from "@/lib/store";
import { CATEGORIES, SMALL_PEOPLE } from "@/lib/types";

type Group = { merchant: string; name: string; category: string; count: number; total: number; fixed: boolean };

const NEEDS_A_LOOK = new Set<string>([SMALL_PEOPLE, "Transfers to people", "Other"]);

function Sheet({ group, onPick, onClose }: { group: Group; onPick: (c: string) => void; onClose: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center md:items-center">
      <motion.div
        className="absolute inset-0 bg-ink/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="relative flex max-h-[85dvh] w-full max-w-prose flex-col gap-3 rounded-t-xl bg-surface px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+20px)] md:rounded-xl md:pb-5"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <div aria-hidden className="h-1.25 w-11 self-center rounded-pill bg-line md:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id="sheet-title" className="truncate font-display text-xl font-bold">
              {group.name}
            </h2>
            <span className="text-sm text-ink-2">What were these {group.count} payments for?</span>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-11 flex-none items-center justify-center rounded-pill border-[1.5px] border-line"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <ul className="flex flex-col overflow-y-auto">
          {CATEGORIES.map((c, i) => {
            const current = c === group.category;
            return (
              <li key={c}>
                <button
                  ref={i === 0 ? first : undefined}
                  type="button"
                  aria-current={current ? "true" : undefined}
                  onClick={() => onPick(c)}
                  className={`flex h-12 w-full items-center justify-between border-b border-line-soft px-1 text-left text-base transition-colors duration-120 hover:bg-paper ${current ? "font-semibold" : ""}`}
                >
                  {c}
                  {current && <span className="text-sm text-chilli-text">Current</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </motion.div>
    </div>
  );
}

export default function FixPage() {
  const { data, fixCategory } = useData();
  const [filter, setFilter] = useState<"look" | "all">("look");
  const [query, setQuery] = useState("");
  const [openMerchant, setOpenMerchant] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, Group>();
    for (const t of data?.transactions ?? []) {
      if (t.direction !== "debit") continue;
      const g = map.get(t.merchant) ?? { merchant: t.merchant, name: t.payee, category: t.category, count: 0, total: 0, fixed: false };
      g.count += 1;
      g.total += t.amount;
      g.category = t.category;
      g.fixed = g.fixed || t.category_source === "user";
      map.set(t.merchant, g);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [data]);

  const shown = groups.filter(
    (g) => (filter === "all" || NEEDS_A_LOOK.has(g.category) || g.fixed) && g.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const open = groups.find((g) => g.merchant === openMerchant) ?? null;

  function close() {
    setOpenMerchant(null);
    returnFocus.current?.focus();
  }

  return (
    <div className="min-h-dvh pb-28 md:pb-16">
      {data?.mode === "demo" && <DemoBanner />}
      <div className="mx-auto flex max-w-page flex-col gap-5 px-5 md:px-12">
        <TopNav />
        <div className="flex animate-rise-in flex-col gap-1.5 pt-4 md:pt-0">
          <Eyebrow>Tag the regulars</Eyebrow>
          <h1 className="font-display text-4xl font-bold tracking-[-0.02em] md:text-5xl">Fix a category</h1>
        </div>
        {!data ? (
          <NoData />
        ) : (
          <>
            <p className="flex max-w-prose animate-rise-in items-start gap-2.5 rounded-md bg-sunk px-4 py-3.5 text-md">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-none" aria-hidden>
                <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" />
              </svg>
              One fix covers every payment to that name, now and in future uploads.
            </p>

            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div role="group" aria-label="Show" className="flex w-fit rounded-pill bg-sunk p-1 text-md font-semibold">
                {(
                  [
                    ["look", "People & other"],
                    ["all", "Everything"],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className="relative h-11 rounded-pill px-4">
                    {filter === id && (
                      <motion.span layoutId="fix-filter" className="absolute inset-0 rounded-pill bg-surface shadow-pill" transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }} />
                    )}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>
              <label className="flex h-12 items-center gap-2 rounded-sm border-[1.5px] border-line bg-surface px-3 md:w-72">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span className="sr-only">Search names</span>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-2" />
              </label>
            </div>

            {toast && (
              <p role="status" className="max-w-prose animate-rise-in rounded-md bg-ink px-4 py-3 text-md text-on-ink">
                {toast}
              </p>
            )}

            {shown.length === 0 ? (
              <p className="rounded-lg bg-surface p-5 text-md text-ink-2">
                {query ? "No names match that search." : "Nothing here needs a look. Switch to Everything to change any category."}
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {shown.map((g, i) => (
                  <li key={g.merchant} className="animate-rise-in" style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        returnFocus.current = e.currentTarget;
                        setOpenMerchant(g.merchant);
                      }}
                      className="flex min-h-18 w-full items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3.5 text-left transition-[transform,border-color] duration-120 hover:border-ink active:scale-[0.98]"
                    >
                      <span className="flex min-w-0 flex-col gap-1">
                        <b className="truncate text-base">{g.name}</b>
                        <span className="tabular text-sm text-ink-2">
                          {g.count} {g.count === 1 ? "payment" : "payments"} · {inr(g.total)}
                        </span>
                      </span>
                      <span
                        className={`flex flex-none items-center gap-1.5 rounded-pill px-3 py-2 text-sm font-semibold ${
                          g.fixed ? "bg-ink text-on-ink" : NEEDS_A_LOOK.has(g.category) ? "bg-sunk" : "bg-chilli/25"
                        }`}
                      >
                        {g.fixed && <span className="sr-only">Fixed by you: </span>}
                        {g.category}
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <AnimatePresence>
        {open && (
          <Sheet
            key={open.merchant}
            group={open}
            onClose={close}
            onPick={(c) => {
              const n = fixCategory(open.merchant, c);
              setToast(`${open.name} is now ${c}. ${n} ${n === 1 ? "payment" : "payments"} updated.`);
              close();
            }}
          />
        )}
      </AnimatePresence>
      <BottomNav />
    </div>
  );
}
