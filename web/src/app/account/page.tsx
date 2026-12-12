"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { BottomNav, TopNav } from "@/components/nav";
import { PrivacyNote } from "@/components/privacy";
import { DemoBanner, ErrorCard, Eyebrow } from "@/components/ui";
import { FriendlyError } from "@/lib/api";
import { useData } from "@/lib/store";
import { track } from "@/lib/analytics";

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2-1.9 3.2-4.7 3.2-8.1z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}

function GuestCard() {
  const { data, overrides, budgets, clear } = useData();
  const [cleared, setCleared] = useState(false);
  // Local and CI end-to-end tests only; the API refuses test logins in production anyway.
  const testLogin = process.env.NEXT_PUBLIC_AUTH_TEST_LOGIN === "1";
  const [busy, setBusy] = useState(false);
  const hasAnything = !!data || Object.keys(overrides).length > 0 || Object.keys(budgets).length > 0;

  return (
    <section className="flex animate-rise-in flex-col gap-3 rounded-lg bg-surface p-5 md:p-7">
      <span className="w-fit rounded-pill bg-sunk px-3 py-1.5 text-sm font-semibold">Guest mode</span>
      <p className="text-base">Nothing is saved anywhere. Close this tab and it&apos;s all gone.</p>
      <p className="text-md text-ink-2">
        Sign in if you want your fixes, budgets and past months kept for next time. Sign in first, then upload:
        what you did as a guest isn&apos;t carried over.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          signIn("google", { redirectTo: "/dashboard" });
        }}
        className="mt-1 flex h-13 items-center justify-center gap-2.5 rounded-md border-[1.5px] border-ink bg-surface font-semibold transition-colors duration-200 hover:bg-sunk disabled:opacity-60"
      >
        <GoogleMark />
        Continue with Google
      </button>
      {testLogin && (
        <button
          type="button"
          onClick={async () => {
            await signIn("test", { user: "e2e-user", redirect: false });
            window.location.reload(); // pick up the new session cookie, as after a Google redirect
          }}
          className="h-11 rounded-md border-[1.5px] border-dashed border-ink-2 text-md font-semibold"
        >
          Test login (local only)
        </button>
      )}
      <button
        type="button"
        disabled={!hasAnything}
        onClick={() => {
          clear();
          track("data_cleared");
          setCleared(true);
        }}
        className="h-12 rounded-md font-semibold underline underline-offset-4 disabled:text-ink-2 disabled:no-underline"
      >
        Clear everything now
      </button>
      {cleared && (
        <p role="status" className="animate-rise-in rounded-md bg-ink px-4 py-3 text-md text-on-ink">
          Done. Everything from this visit is gone.
        </p>
      )}
    </section>
  );
}

function SignedInCard({ onDeleted }: { onDeleted: () => void }) {
  const { signOutAndClear, deleteAccount, syncing } = useData();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <section className="flex animate-rise-in flex-col gap-3 rounded-lg bg-surface p-5 md:p-7">
        <span className="flex w-fit items-center gap-1.5 rounded-pill bg-ok/12 px-3 py-1.5 text-sm font-semibold text-ok">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m5 12 4 4 10-10" />
          </svg>
          Signed in with Google
        </span>
        <p className="text-base">
          We keep your parsed payments, category fixes and budgets. Not your email, not your name, not the PDF.
        </p>
        {syncing && (
          <p role="status" className="text-md text-ink-2">
            Bringing in your saved months…
          </p>
        )}
        <button
          type="button"
          onClick={() => signOutAndClear()}
          className="h-12 rounded-md border-[1.5px] border-ink bg-surface font-semibold transition-colors duration-200 hover:bg-sunk"
        >
          Sign out
        </button>
      </section>

      <section className="flex animate-rise-in flex-col gap-3 rounded-lg border-[1.5px] border-line bg-surface p-5 [animation-delay:60ms] md:p-7">
        <h2 className="text-base font-semibold">Delete my account and all data</h2>
        <p className="text-md text-ink-2">Removes every payment, fix and budget we hold for you, straight away. This can&apos;t be undone.</p>
        {!asking ? (
          <button
            type="button"
            onClick={() => setAsking(true)}
            className="h-12 rounded-md border-[1.5px] border-over bg-surface font-semibold text-over transition-colors duration-200 hover:bg-paper"
          >
            Delete my account and all data
          </button>
        ) : (
          <div role="alertdialog" aria-labelledby="confirm-delete" className="flex animate-rise-in flex-col gap-3 rounded-md bg-paper p-4">
            <span id="confirm-delete" className="text-base font-semibold">
              Delete everything for good?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  setError(null);
                  try {
                    await deleteAccount();
                    onDeleted();
                  } catch (e) {
                    setError(e instanceof FriendlyError ? e : new FriendlyError("server", "That didn't go through.", "Nothing was deleted. Try again in a minute."));
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="h-12 flex-1 rounded-md bg-over font-semibold text-surface disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Yes, delete it all"}
              </button>
              <button type="button" onClick={() => setAsking(false)} className="h-12 flex-1 rounded-md border-[1.5px] border-ink bg-surface font-semibold">
                Keep it
              </button>
            </div>
          </div>
        )}
        {error && <ErrorCard title={error.message} next={error.nextStep} />}
      </section>
    </div>
  );
}

export default function AccountPage() {
  const { data, signedIn, syncError } = useData();
  const [deleted, setDeleted] = useState(false);
  return (
    <div className="min-h-dvh pb-28 md:pb-16">
      {data?.mode === "demo" && <DemoBanner />}
      <div className="mx-auto flex max-w-page flex-col gap-5 px-5 md:px-12">
        <TopNav />
        <div className="flex animate-rise-in flex-col gap-1.5 pt-4 md:pt-0">
          <Eyebrow>Account</Eyebrow>
          <h1 className="font-display text-4xl font-bold tracking-[-0.02em] md:text-5xl">Your data, your call</h1>
        </div>
        {deleted && (
          <p role="status" className="animate-rise-in rounded-lg bg-ink p-5 text-base text-on-ink">
            Done. Your account and everything in it is gone. You&apos;re signed out.
          </p>
        )}
        {syncError && <ErrorCard title="We couldn't sync your account." next={syncError} />}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
          {signedIn ? <SignedInCard onDeleted={() => setDeleted(true)} /> : <GuestCard />}
          <PrivacyNote />
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
