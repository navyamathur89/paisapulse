import type { ApiError, FileResult, ParseResult, ParsedTxn, Summary, Txn } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** An error the user can act on, in the brand voice. */
export class FriendlyError extends Error {
  constructor(
    public code: string,
    message: string,
    public nextStep: string,
    public files?: FileResult[],
  ) {
    super(message);
  }
  static from(e: ApiError, files?: FileResult[]) {
    return new FriendlyError(e.code, e.message, e.next_step, files);
  }
}

const OFFLINE = new FriendlyError(
  "offline",
  "We couldn't reach PaisaPulse just now.",
  "Check your connection and try again. Your file hasn't been sent anywhere else.",
);

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, cache: "no-store" });
  } catch {
    throw OFFLINE;
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (body?.error) throw FriendlyError.from(body.error, body.files);
    if (res.status === 400 && path === "/parse")
      throw new FriendlyError("too_many_files", `You can upload up to ${MAX_FILES} files at once.`, "Pick fewer files and try again.");
    throw new FriendlyError("server", "Something went wrong on our side.", "Try again in a minute.");
  }
  return body as T;
}

/** Sends the files in the request body (never the URL). Nothing is stored. */
export function parseFiles(files: File[], password: string): Promise<ParseResult> {
  const form = new FormData();
  for (const f of files) form.append("files", f, f.name);
  if (password) form.append("password", password);
  return call<ParseResult>("/parse", { method: "POST", body: form });
}

export async function categorizeTxns(transactions: ParsedTxn[], overrides: Record<string, string>): Promise<Txn[]> {
  const res = await call<{ transactions: Txn[] }>("/categorize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transactions, overrides }),
  });
  return res.transactions;
}

export function loadDemo(): Promise<{ transactions: Txn[]; summary: Summary; categories: string[] }> {
  return call("/demo");
}

// ------------------------------------------------------------------ signed-in only

function authed(token: string, init: RequestInit = {}): RequestInit {
  return { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } };
}

export const account = {
  hello: (token: string) => call<{ is_new_user: boolean }>("/me", authed(token)),
  overrides: (token: string) => call<{ overrides: Record<string, string> }>("/me/overrides", authed(token)),
  saveOverrides: (token: string, overrides: Record<string, string>) =>
    call("/me/overrides", authed(token, { method: "PUT", body: JSON.stringify({ overrides }) })),
  budgets: (token: string) => call<{ budgets: Record<string, number> }>("/me/budgets", authed(token)),
  saveBudgets: (token: string, budgets: Record<string, number>) =>
    call("/me/budgets", authed(token, { method: "PUT", body: JSON.stringify({ budgets }) })),
  saveStatement: (token: string, transactions: ParsedTxn[]) =>
    call<{ saved: number; already_saved: number }>("/me/statements", authed(token, { method: "POST", body: JSON.stringify({ transactions }) })),
  transactions: (token: string) => call<{ transactions: ParsedTxn[]; months: string[] }>("/me/transactions", authed(token)),
  remove: (token: string) => call<{ deleted: boolean }>("/me", authed(token, { method: "DELETE" })),
};
