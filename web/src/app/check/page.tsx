"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppBar, Eyebrow, NoData, SUPPORT_EMAIL } from "@/components/ui";
import { fmtDayYear, inr, isoToDate } from "@/lib/money";
import { useData } from "@/lib/store";
import { track } from "@/lib/analytics";

function Tick() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden className="animate-tick">
      <circle cx="12" cy="12" r="11" className="fill-ok-bar" />
      <path
        d="m7 12.5 3.2 3.2L17 9"
        pathLength={1000}
        className="animate-draw stroke-on-ink [stroke-dasharray:1000] [animation-delay:200ms]"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CheckPage() {
  const router = useRouter();
  const { data, confirm } = useData();
  const [help, setHelp] = useState(false);

  if (!data) {
    return (
      <div className="mx-auto flex max-w-prose flex-col gap-5 px-5 pb-10">
        <AppBar back={{ href: "/", label: "Home" }} />
        <NoData title="No statement read yet." />
      </div>
    );
  }

  const s = data.summary;
  const failed = data.files.filter((f) => f.status === "error");

  return (
    <div className="mx-auto flex min-h-dvh max-w-prose flex-col gap-5 px-5 pb-8">
      <AppBar back={{ href: "/upload", label: "Back" }} />
      <div className="flex animate-rise-in flex-col gap-2">
        <Eyebrow>Step 3 of 3 · Quick check</Eyebrow>
        <h1 className="font-display text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">Do these match your statement?</h1>
        <p className="text-md text-ink-2">Compare with the totals at the top of your PDF before you trust anything else.</p>
      </div>

      <section aria-label="What we read" className="flex flex-col overflow-hidden rounded-lg bg-surface">
        <div className="flex items-center justify-between bg-ink px-5 py-4 text-md text-on-ink">
          <span>{s.source}</span>
          <span className="tabular flex items-center gap-2">
            {s.count.toLocaleString("en-IN")} transactions
            <Tick />
          </span>
        </div>
        <dl className="flex flex-col gap-4 p-5">
          <div className="flex items-baseline justify-between gap-4 text-md">
            <dt className="text-ink-2">Dates</dt>
            <dd className="tabular text-right font-semibold">
              {fmtDayYear(isoToDate(s.date_from))} – {fmtDayYear(isoToDate(s.date_to))}
            </dd>
          </div>
          <div className="h-px bg-line-soft" />
          <div className="flex animate-rise-in flex-col gap-1">
            <dt className="text-md text-ink-2">Money out</dt>
            <dd className="tabular font-display text-[38px] font-bold tracking-[-0.01em]">{inr(s.money_out, { paise: true })}</dd>
          </div>
          <div className="flex animate-rise-in flex-col gap-1 [animation-delay:80ms]">
            <dt className="text-md text-ink-2">Money in</dt>
            <dd className="tabular font-display text-[38px] font-bold tracking-[-0.01em] text-ok">{inr(s.money_in, { paise: true })}</dd>
          </div>
          {(s.duplicates_removed ?? 0) > 0 && (
            <p className="text-sm text-ink-2">
              {s.duplicates_removed} payments appeared in more than one file, so we counted them once.
            </p>
          )}
        </dl>
      </section>

      {failed.length > 0 && (
        <p className="rounded-md bg-sunk p-4 text-md">
          {failed.length === 1 ? "One file" : `${failed.length} files`} couldn&apos;t be read: {failed[0].error?.message}{" "}
          {failed[0].error?.next_step}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <button
          type="button"
          onClick={() => {
            track("totals_confirmed");
            void confirm();
            router.push("/dashboard");
          }}
          className="cta inline-flex h-14 items-center justify-center gap-2 rounded-md bg-chilli text-lg font-semibold"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12 4 4 10-10" />
          </svg>
          These match my statement
        </button>
        <button
          type="button"
          aria-expanded={help}
          aria-controls="wrong-help"
          onClick={() => {
            if (!help) track("parse_reported_wrong", { source_app: s.source });
            setHelp((h) => !h);
          }}
          className="h-13 rounded-md border-[1.5px] border-ink bg-surface text-base font-semibold transition-colors duration-200 hover:bg-sunk"
        >
          Something looks wrong
        </button>
        {help && (
          <div id="wrong-help" role="status" className="flex animate-rise-in flex-col gap-2 rounded-lg bg-surface p-4 text-md">
            <b>Thanks for telling us.</b>
            <span className="text-ink-2">
              Check the PDF covers the months you expected, or write to us at{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink underline underline-offset-4">
                {SUPPORT_EMAIL}
              </a>{" "}
              so we can fix the reader. Please don&apos;t attach your statement.
            </span>
            <Link href="/upload" className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Upload a different file
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
