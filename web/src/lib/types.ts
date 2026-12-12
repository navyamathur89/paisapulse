export type Direction = "debit" | "credit";

/** One payment as /parse returns it. Lives in browser memory only for guests. */
export type ParsedTxn = {
  date: string; // YYYY-MM-DD
  time: string;
  payee: string;
  direction: Direction;
  amount: number;
  narration: string;
  source_app: string;
  txn_hash: string;
};

/** A payment after /categorize. */
export type Txn = ParsedTxn & {
  merchant: string;
  category: string;
  category_source: "rule" | "user";
};

export type Summary = {
  count: number;
  date_from: string;
  date_to: string;
  money_out: number;
  money_in: number;
  source: string;
  duplicates_removed?: number;
};

export type ApiError = { code: string; message: string; next_step: string };

export type FileResult = {
  index: number;
  status: "success" | "error";
  source_app: string | null;
  txn_count: number;
  txn_count_bucket: string;
  duration_ms: number;
  error: ApiError | null;
};

export type ParseResult = { transactions: ParsedTxn[]; summary: Summary; files: FileResult[] };

export const MONEY_IN = "Money in";
export const SMALL_PEOPLE = "Small payments to people";

/** The 11 categories in paisapulse/categorize.py, in the same order. */
export const CATEGORIES = [
  "Food delivery",
  "Quick commerce",
  "Food & dining",
  "Cabs & travel",
  "Shopping",
  "Entertainment",
  "Subscriptions",
  "Bills & recharges",
  "Transfers to people",
  "Small payments to people",
  "Other",
] as const;
