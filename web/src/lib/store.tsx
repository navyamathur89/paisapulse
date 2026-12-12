"use client";

/**
 * App data. Guests: React state only, never localStorage, sessionStorage, IndexedDB or cookies,
 * so closing the tab clears it (privacy rule 2). Signed in: the same state, plus every fix,
 * budget and confirmed statement is saved to the account through the API.
 */
import { MotionConfig } from "motion/react";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { account, categorizeTxns, FriendlyError } from "./api";
import { track, trackOnce } from "./analytics";
import type { FileResult, ParsedTxn, Summary, Txn } from "./types";

export type Mode = "demo" | "guest" | "account";

type Dataset = {
  mode: Mode;
  transactions: Txn[];
  summary: Summary;
  files: FileResult[];
  confirmed: boolean; // "These match my statement" clicked (demo and saved data skip this)
  loadId: number;
};

type Store = {
  data: Dataset | null;
  overrides: Record<string, string>; // merchant -> category
  budgets: Record<string, number>; // category -> monthly limit
  signedIn: boolean;
  syncing: boolean;
  syncError: string | null;
  isNewUser: boolean | null;
  load: (d: Omit<Dataset, "loadId" | "confirmed">) => void;
  /** "These match my statement": signed in, this also saves the statement to the account. */
  confirm: () => Promise<void>;
  /** Fix one merchant's category: every payment to it follows, now and in later uploads. */
  fixCategory: (merchant: string, category: string) => number;
  setBudget: (category: string, limit: number) => void;
  removeBudget: (category: string) => void;
  clear: () => void;
  signOutAndClear: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

export function summarise(txns: { date: string; direction: string; amount: number }[], source: string): Summary {
  const dates = txns.map((t) => t.date).sort();
  const out = txns.filter((t) => t.direction === "debit").reduce((a, t) => a + t.amount, 0);
  const inn = txns.filter((t) => t.direction === "credit").reduce((a, t) => a + t.amount, 0);
  return {
    count: txns.length,
    date_from: dates[0] ?? "",
    date_to: dates.at(-1) ?? "",
    money_out: Math.round(out * 100) / 100,
    money_in: Math.round(inn * 100) / 100,
    source,
  };
}

const strip = (t: Txn): ParsedTxn => ({
  date: t.date,
  time: t.time,
  payee: t.payee,
  direction: t.direction,
  amount: t.amount,
  narration: t.narration,
  source_app: t.source_app,
  txn_hash: t.txn_hash,
});

/** Lives inside SessionProvider (signed-in visitors only) and reports the API token upward. */
function SessionBridge({ onToken }: { onToken: (t: string | null) => void }) {
  const session = useSession();
  const token = session.status === "authenticated" && !session.data?.error ? (session.data?.idToken ?? null) : null;
  useEffect(() => onToken(token), [token, onToken]);
  return null;
}

export function DataProvider({ children }: { children: React.ReactNode }) {
  // Only visitors with a session cookie load the sign-in session; guests get no cookies.
  const [hasSession, setHasSession] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/signed-in", { cache: "no-store" })
      .then((r) => r.json())
      .then((b) => {
        setHasSession(!!b.signedIn);
        trackOnce("app_opened", "app_opened", { signed_in: !!b.signedIn });
      })
      .catch(() => setHasSession(false));
  }, []);
  return (
    <DataStore token={token} onSignedOut={() => {
      setHasSession(false);
      setToken(null);
    }}>
      {hasSession && (
        <SessionProvider refetchOnWindowFocus={false}>
          <SessionBridge onToken={setToken} />
        </SessionProvider>
      )}
      {/* Motion follows the device's reduced-motion setting everywhere. */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </DataStore>
  );
}

function DataStore({ token, onSignedOut, children }: { token: string | null; onSignedOut: () => void; children: React.ReactNode }) {

  const [data, setData] = useState<Dataset | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isNewUser, setIsNewUser] = useState<boolean | null>(null);
  const syncedFor = useRef<string | null>(null);

  const load = useCallback<Store["load"]>((d) => {
    setData((prev) => ({ ...d, confirmed: d.mode !== "guest", loadId: (prev?.loadId ?? 0) + 1 }));
  }, []);

  const fail = (e: unknown) =>
    setSyncError(e instanceof FriendlyError ? `${e.message} ${e.nextStep}` : "We couldn't save that to your account. Try again in a minute.");

  /** Pull everything saved for this account and show it. */
  const reloadSaved = useCallback(async (tok: string, ovr: Record<string, string>) => {
    const saved = await account.transactions(tok);
    if (!saved.transactions.length) return false;
    const txns = await categorizeTxns(saved.transactions, ovr);
    setData((prev) => ({
      mode: "account",
      transactions: txns,
      summary: summarise(txns, "Saved"),
      files: [],
      confirmed: true,
      loadId: (prev?.loadId ?? 0) + 1,
    }));
    return true;
  }, []);

  // On sign-in: load the fixes, budgets and statements saved to the account.
  useEffect(() => {
    if (!token || syncedFor.current === token) return;
    syncedFor.current = token;
    (async () => {
      setSyncing(true);
      setSyncError(null);
      try {
        const hello = await account.hello(token);
        setIsNewUser(hello.is_new_user);
        trackOnce("signed_in", "signed_in", { is_new_user: hello.is_new_user });
        const [o, b] = await Promise.all([account.overrides(token), account.budgets(token)]);
        setOverrides(o.overrides);
        setBudgets(b.budgets);
        await reloadSaved(token, o.overrides);
      } catch (e) {
        fail(e);
      } finally {
        setSyncing(false);
      }
    })();
  }, [token, reloadSaved]);

  const confirm = useCallback(async () => {
    if (!data) return;
    setData((prev) => (prev ? { ...prev, confirmed: true } : prev));
    if (!token || data.mode !== "guest") return;
    try {
      await account.saveStatement(token, data.transactions.map(strip));
      await reloadSaved(token, overrides);
    } catch (e) {
      fail(e);
    }
  }, [data, token, overrides, reloadSaved]);

  const fixCategory = useCallback<Store["fixCategory"]>(
    (merchant, category) => {
      const from = data?.transactions.find((t) => t.merchant === merchant && t.direction === "debit")?.category ?? "unknown";
      if (from !== category) track("category_fixed", { from_category: from, to_category: category });
      const next = { ...overrides, [merchant]: category };
      setOverrides(next);
      const hits = data?.transactions.filter((t) => t.merchant === merchant && t.direction === "debit").length ?? 0;
      setData((prev) =>
        prev
          ? {
              ...prev,
              transactions: prev.transactions.map((t) =>
                t.merchant === merchant && t.direction === "debit" ? { ...t, category, category_source: "user" } : t,
              ),
            }
          : prev,
      );
      if (token && data?.mode !== "demo") account.saveOverrides(token, next).catch(fail);
      return hits;
    },
    [data, overrides, token],
  );

  const persistBudgets = useCallback(
    (next: Record<string, number>) => {
      setBudgets(next);
      if (token) account.saveBudgets(token, next).catch(fail);
    },
    [token],
  );
  const setBudget = useCallback(
    (category: string, limit: number) => {
      track("budget_set", { category });
      persistBudgets({ ...budgets, [category]: limit });
    },
    [budgets, persistBudgets],
  );
  const removeBudget = useCallback(
    (category: string) => {
      const next = { ...budgets };
      delete next[category];
      track("budget_removed", { category });
      persistBudgets(next);
    },
    [budgets, persistBudgets],
  );

  const clear = useCallback(() => {
    setData(null);
    setOverrides({});
    setBudgets({});
    setSyncError(null);
  }, []);

  const signOutAndClear = useCallback(async () => {
    clear();
    syncedFor.current = null;
    await signOut({ redirect: false });
    onSignedOut();
  }, [clear, onSignedOut]);

  const deleteAccount = useCallback(async () => {
    if (!token) return;
    await account.remove(token); // throws a FriendlyError the Account screen shows
    track("account_deleted");
    await signOutAndClear();
  }, [token, signOutAndClear]);

  const value = useMemo<Store>(
    () => ({
      data,
      overrides,
      budgets,
      signedIn: !!token,
      syncing,
      syncError,
      isNewUser,
      load,
      confirm,
      fixCategory,
      setBudget,
      removeBudget,
      clear,
      signOutAndClear,
      deleteAccount,
    }),
    [data, overrides, budgets, token, syncing, syncError, isNewUser, load, confirm, fixCategory, setBudget, removeBudget, clear, signOutAndClear, deleteAccount],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useData must be used inside <DataProvider>");
  return s;
}
