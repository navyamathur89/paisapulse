"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Lock } from "@/components/icons";
import { AppBar, ErrorCard, Eyebrow } from "@/components/ui";
import { categorizeTxns, FriendlyError, MAX_FILE_BYTES, MAX_FILES, parseFiles } from "@/lib/api";
import { useData } from "@/lib/store";
import { bucket, track } from "@/lib/analytics";
import type { FileResult } from "@/lib/types";

function trackFiles(files: FileResult[]) {
  for (const f of files)
    track("parse_completed", { status: f.status, source_app: f.source_app ?? "unknown", txn_count: f.txn_count_bucket, duration_ms: f.duration_ms });
}

const GUIDES = {
  gpay: [
    "Open Google Pay, tap your photo, then Settings.",
    "Go to Privacy & security, then Data & personalisation.",
    "Tap Download statement, pick the months, save the PDF.",
  ],
  phonepe: [
    "Open PhonePe and tap History.",
    "Tap Download statement at the top.",
    "Choose the dates and save the PDF from your email.",
  ],
} as const;

function AppTabs() {
  const [app, setApp] = useState<keyof typeof GUIDES>("gpay");
  const id = useId();
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-surface p-4">
      <div role="tablist" aria-label="Your UPI app" className="relative flex rounded-pill bg-sunk p-1 text-md font-semibold">
        <span
          aria-hidden
          className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-pill bg-surface shadow-pill transition-transform duration-200 ease-in-out"
          style={{ transform: app === "gpay" ? "none" : "translateX(100%)" }}
        />
        {(["gpay", "phonepe"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`${id}-${k}`}
            aria-selected={app === k}
            aria-controls={`${id}-panel`}
            onClick={() => setApp(k)}
            className="relative h-11 flex-1 rounded-pill"
          >
            {k === "gpay" ? "Google Pay" : "PhonePe"}
          </button>
        ))}
      </div>
      <ol id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${app}`} className="flex flex-col gap-2.5 text-md">
        {GUIDES[app].map((text, i) => (
          <li key={text} className="flex animate-rise-in items-start gap-3" style={{ animationDelay: `${i * 40}ms` }}>
            <span className="tabular inline-flex size-7 flex-none items-center justify-center rounded-pill border-[1.5px] border-ink text-sm font-semibold">
              {i + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The statement slides along a dashed track while we read it (ref 13). */
function Reading({ files }: { files: number }) {
  return (
    <div role="status" aria-live="polite" className="flex animate-rise-in flex-col gap-3 rounded-lg bg-surface p-5">
      <div className="flex justify-between text-md">
        <b>{files > 1 ? `Reading ${files} statements…` : "Reading your statement…"}</b>
      </div>
      <div aria-hidden className="relative mt-1 h-8">
        <div className="absolute top-3.5 right-0 left-0 h-0.5 border-t-2 border-dashed border-ink" />
        <svg width="28" height="34" viewBox="0 0 28 34" fill="none" className="absolute -top-0.5 animate-slide-track">
          <path d="M3 2h14l8 8v22H3z" className="fill-chilli stroke-ink" strokeWidth="2" strokeLinejoin="round" />
          <path d="M17 2v8h8" className="stroke-ink" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </div>
      <span className="text-sm text-ink-2">Nothing is saved while this runs.</span>
    </div>
  );
}

export default function UploadPage() {
  const router = useRouter();
  const { load, overrides } = useData();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  function pick(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    const picked = [...list];
    const bad = picked.find((f) => !/\.(pdf|csv)$/i.test(f.name));
    if (bad) return setError(new FriendlyError("unsupported_type", "We can read PDF and CSV files only.", "Download the statement as a PDF and try again."));
    const big = picked.find((f) => f.size > MAX_FILE_BYTES);
    if (big) return setError(new FriendlyError("too_large", "That file is over 10 MB.", "Pick fewer months when you download the statement."));
    const next = [...files, ...picked].slice(0, MAX_FILES);
    if (files.length + picked.length > MAX_FILES)
      setError(new FriendlyError("too_many_files", `You can upload up to ${MAX_FILES} files at once.`, "We kept the first five."));
    setFiles(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!files.length || busy) return;
    setBusy(true);
    setError(null);
    track("statement_uploaded", { files: files.length, has_csv: files.some((f) => /\.csv$/i.test(f.name)) });
    try {
      const parsed = await parseFiles(files, password);
      trackFiles(parsed.files);
      const transactions = await categorizeTxns(parsed.transactions, overrides);
      load({ mode: "guest", transactions, summary: parsed.summary, files: parsed.files });
      setFiles([]);
      setPassword("");
      router.push("/check");
    } catch (err) {
      if (err instanceof FriendlyError && err.files) trackFiles(err.files);
      else track("parse_completed", { status: "error", source_app: "unknown", txn_count: bucket(0), duration_ms: 0 });
      setError(err instanceof FriendlyError ? err : new FriendlyError("unknown", "Something went wrong reading that file.", "Try again, or download a fresh copy."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-prose flex-col gap-5 px-5 pb-10">
      <AppBar back={{ href: "/", label: "Back" }} />
      <div className="flex animate-rise-in flex-col gap-2">
        <Eyebrow>Step 2 of 3</Eyebrow>
        <h1 className="font-display text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">Upload your statement</h1>
      </div>

      <AppTabs />

      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files);
          }}
          className={`lift flex cursor-pointer flex-col items-center gap-2.5 rounded-lg border-2 border-dashed border-ink px-5 py-7 text-center transition-colors duration-200 ${
            dragging ? "bg-sunk" : "bg-surface"
          }`}
        >
          <svg width="56" height="56" viewBox="0 0 56 56" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14 6h20l10 10v32a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" className="fill-paper stroke-ink" />
            <path d="M34 6v10h10" className="stroke-ink" />
            <path d="M28 40V24M21 31l7-7 7 7" className="stroke-chilli" strokeWidth="2.5" />
          </svg>
          <b className="text-lg">{dragging ? "Drop it here" : "Choose your statement PDF"}</b>
          <span className="text-md text-ink-2">Or drop it here. Up to 10 MB each, up to five files.</span>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.csv,application/pdf,text/csv"
            multiple
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files);
              e.target.value = "";
            }}
          />
        </label>

        {files.length > 0 && (
          <ul aria-label="Files to read" className="flex flex-col gap-2">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex animate-rise-in items-center justify-between gap-3 rounded-md bg-surface py-1 pr-1 pl-4 text-md">
                <span className="truncate">{f.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="inline-flex size-11 flex-none items-center justify-center rounded-md hover:bg-sunk"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="pw" className="text-md font-semibold">
            PDF password <span className="font-normal text-ink-2">(only if it has one)</span>
          </label>
          <input
            id="pw"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Usually not needed"
            className="h-12 rounded-sm border-[1.5px] border-ink-2 bg-surface px-3.5 text-base placeholder:text-ink-2"
          />
        </div>

        <p className="text-md text-ink-2">
          Use another app?{" "}
          <button type="button" onClick={() => inputRef.current?.click()} className="font-semibold text-ink underline underline-offset-4">
            Upload a CSV
          </button>{" "}
          with date, description and amount columns.
        </p>

        {error && <ErrorCard title={error.message} next={error.nextStep} />}
        {busy && <Reading files={files.length} />}

        <div className="flex flex-col gap-3">
          <button
            type="submit"
            disabled={!files.length || busy}
            className="cta h-14 rounded-md bg-chilli text-lg font-semibold disabled:cursor-not-allowed disabled:border-line disabled:bg-sunk disabled:text-ink-2 disabled:shadow-none"
          >
            {busy ? "Reading…" : "Read my statement"}
          </button>
          <p className="flex items-start gap-2 text-sm text-ink-2">
            <Lock className="mt-px flex-none text-ok" />
            Read in memory, never stored. No bank login, no SMS.
          </p>
        </div>
      </form>
    </div>
  );
}
