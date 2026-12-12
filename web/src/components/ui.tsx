"use client";

import Link from "next/link";
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { LogoMark } from "./icons";

export const SUPPORT_EMAIL = "navyamathur89@gmail.com";

/** Top bar for the app screens: logo home link plus an optional back link. */
export function AppBar({ back }: { back?: { href: string; label: string } }) {
  return (
    <div className="flex items-center justify-between py-3">
      {back ? (
        <Link href={back.href} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-md font-medium hover:text-chilli-text">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
          {back.label}
        </Link>
      ) : (
        <span />
      )}
      <Link href="/" aria-label="PaisaPulse home" className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-bold">
        <LogoMark size={26} />
        <span className="hidden sm:inline">PaisaPulse</span>
      </Link>
    </div>
  );
}

export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-xs font-semibold tracking-[0.08em] text-chilli-text uppercase ${className}`}>{children}</p>;
}

/** What happened, then what to do next. Calm: no red, no exclamation marks. */
export function ErrorCard({ title, next, children }: { title: string; next: string; children?: React.ReactNode }) {
  return (
    <div role="alert" className="flex animate-rise-in gap-3 rounded-lg border-[1.5px] border-warn bg-surface p-4 md:p-5">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mt-0.5 flex-none text-warn" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 16.5v.5" />
      </svg>
      <div className="flex flex-col gap-1 text-md">
        <b>{title}</b>
        <span className="text-ink-2">{next}</span>
        {children}
      </div>
    </div>
  );
}

/** Empty state for a screen that needs data first. */
export function NoData({ title = "Nothing to show yet." }: { title?: string }) {
  return (
    <div className="flex animate-rise-in flex-col items-start gap-4 rounded-lg bg-surface p-6">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      <p className="text-md text-ink-2">Upload a statement or look around with made-up data first.</p>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        <Link href="/upload" className="cta inline-flex h-13 items-center justify-center rounded-md bg-chilli px-5 font-semibold">
          Upload statement
        </Link>
        <Link href="/demo" className="inline-flex h-13 items-center justify-center rounded-md border-[1.5px] border-ink bg-surface px-5 font-semibold">
          Try with sample data
        </Link>
      </div>
    </div>
  );
}

/** Number that counts up from 0 over 360 ms once per mount (skipped under reduced motion). */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const controls = animate(0, value, { duration: 0.36, ease: [0.2, 0.8, 0.2, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [value, reduce]);
  return (
    <>
      <span aria-hidden>{format(reduce ? value : shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

export function DemoBanner() {
  return (
    <div role="status" className="bg-ink text-on-ink">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-3 px-5 py-2 text-md md:px-12">
        <span>This is made-up data. Nothing here is real.</span>
        <Link href="/upload" className="inline-flex min-h-11 items-center font-semibold text-chilli-soft underline underline-offset-4">
          Upload my statement instead
        </Link>
      </div>
    </div>
  );
}
