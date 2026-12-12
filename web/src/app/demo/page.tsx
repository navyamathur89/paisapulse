"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppBar, ErrorCard } from "@/components/ui";
import { FriendlyError, loadDemo } from "@/lib/api";
import { useData } from "@/lib/store";
import { track } from "@/lib/analytics";

/** Loads made-up data, then goes straight to the dashboard (skips upload and check). */
export default function DemoPage() {
  const router = useRouter();
  const { load } = useData();
  const [error, setError] = useState<FriendlyError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadDemo()
      .then((d) => {
        if (!live) return;
        load({ mode: "demo", transactions: d.transactions, summary: d.summary, files: [] });
        track("demo_loaded");
        router.replace("/dashboard");
      })
      .catch((e) => live && setError(e instanceof FriendlyError ? e : new FriendlyError("unknown", "The sample data didn't load.", "Try again in a moment.")));
    return () => {
      live = false;
    };
  }, [attempt, load, router]);

  return (
    <div className="mx-auto flex max-w-prose flex-col gap-5 px-5 pb-10">
      <AppBar back={{ href: "/", label: "Back" }} />
      {error ? (
        <ErrorCard title={error.message} next={error.nextStep}>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAttempt((a) => a + 1);
            }}
            className="mt-2 inline-flex h-11 w-fit items-center rounded-md bg-ink px-4 font-semibold text-on-ink"
          >
            Try again
          </button>
        </ErrorCard>
      ) : (
        <p role="status" className="animate-rise-in rounded-lg bg-surface p-5 text-md">
          Making up a month of a Mumbai student&apos;s spending…
        </p>
      )}
    </div>
  );
}
