"""Statement parsers for PaisaPulse.

Each parser turns the text of a UPI statement PDF into a list of transactions:
    {date, time, payee, direction ('debit'|'credit'), amount, narration, source_app, txn_hash}

The PDF is read in memory only. Nothing is written to disk.
"""
from __future__ import annotations

import hashlib
import io
import re
from datetime import datetime

import pdfplumber
import pandas as pd

# Currency prefix as it may come out of pdfplumber: ₹, Rs, Rs., INR, or a stray glyph.
CUR = r"(?:₹|Rs\.?|INR|\x60)?\s*"
AMT = r"([\d,]+(?:\.\d{1,2})?)"
TIME_RE = re.compile(r"^(\d{1,2}:\d{2}\s?(?:am|pm|AM|PM))\b")

# PhonePe: "Nov 30, 2026 Paid to SWIGGY DEBIT ₹245"
PHONEPE_RE = re.compile(
    r"^([A-Z][a-z]{2} \d{1,2}, \d{4})\s+(.+?)\s+(DEBIT|CREDIT)\s+" + CUR + AMT + r"\s*$"
)
# Google Pay: "01 Nov, 2026 Paid to Swiggy ₹245" or "01Nov,2026 ..." (spacing varies)
GPAY_RE = re.compile(
    r"^(\d{1,2}\s?[A-Z][a-z]{2},?\s?\d{4})\s+((?:Paid to|Received from|Sent to|Paid)\s.+?)\s+" + CUR + AMT + r"\s*$"
)

PAYEE_PREFIXES = [
    "Paid to", "Received from", "Sent to", "Money sent to", "Payment to",
    "Bill paid -", "Bill paid", "Mobile recharged", "Paid",
]


def _clean_amount(s: str) -> float:
    return float(s.replace(",", ""))


def _payee(details: str) -> str:
    d = details.strip()
    for p in PAYEE_PREFIXES:
        if d.lower().startswith(p.lower()):
            rest = d[len(p):].strip(" -:")
            return rest or d
    return d


def _hash(*parts) -> str:
    return hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()[:16]


def _parse_date(s: str) -> datetime.date:
    s = re.sub(r"\s+", " ", s.replace(",", ", ")).replace(" ,", ",")
    s = re.sub(r"(\d)([A-Z])", r"\1 \2", s)  # "01Nov" -> "01 Nov"
    s = re.sub(r",\s*", ", ", s)
    for fmt in ("%b %d, %Y", "%d %b, %Y", "%d %b %Y"):
        try:
            return datetime.strptime(s.strip(), fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Unrecognised date: {s!r}")


def parse_phonepe_text(text: str) -> list[dict]:
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    rows = []
    for i, line in enumerate(lines):
        m = PHONEPE_RE.match(line)
        if not m:
            continue
        date_s, details, kind, amt = m.groups()
        time_s = ""
        if i + 1 < len(lines):
            t = TIME_RE.match(lines[i + 1])
            if t:
                time_s = t.group(1)
        rows.append({
            "date": _parse_date(date_s),
            "time": time_s,
            "payee": _payee(details),
            "direction": "debit" if kind == "DEBIT" else "credit",
            "amount": _clean_amount(amt),
            "narration": details,
            "source_app": "PhonePe",
        })
    return rows


def parse_gpay_text(text: str) -> list[dict]:
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    rows = []
    for i, line in enumerate(lines):
        m = GPAY_RE.match(line)
        if not m:
            continue
        date_s, details, amt = m.groups()
        time_s = ""
        if i + 1 < len(lines):
            t = TIME_RE.match(lines[i + 1])
            if t:
                time_s = t.group(1)
        direction = "credit" if details.lower().startswith("received") else "debit"
        rows.append({
            "date": _parse_date(date_s),
            "time": time_s,
            "payee": _payee(details),
            "direction": direction,
            "amount": _clean_amount(amt),
            "narration": details,
            "source_app": "Google Pay",
        })
    return rows


def detect_source(text: str) -> str:
    t = text.lower()
    if "phonepe" in t or re.search(r"\b(DEBIT|CREDIT)\b", text):
        return "PhonePe"
    if "google pay" in t or "gpay" in t or "upi transaction id" in t:
        return "Google Pay"
    return "unknown"


PARSERS = {"PhonePe": parse_phonepe_text, "Google Pay": parse_gpay_text}


def pdf_to_text(file_bytes: bytes, password: str | None = None) -> str:
    with pdfplumber.open(io.BytesIO(file_bytes), password=password or None) as pdf:
        # x_tolerance=1.5 keeps the spaces between words (the default glues "Paid to ZEPTO" into "PaidtoZEPTO").
        return "\n".join((page.extract_text(x_tolerance=1.5) or "") for page in pdf.pages)


def parse_text(text: str) -> tuple[list[dict], str]:
    """Try the detected parser first, then the others. Returns (rows, source)."""
    source = detect_source(text)
    order = [source] + [s for s in PARSERS if s != source] if source in PARSERS else list(PARSERS)
    for s in order:
        rows = PARSERS[s](text)
        if rows:
            return rows, s
    return [], "unknown"


def to_dataframe(rows: list[dict]) -> pd.DataFrame:
    df = pd.DataFrame(rows)
    if df.empty:
        return df
    df["txn_hash"] = _occurrence_hashes(df, ["date", "time", "amount", "direction", "narration"])
    df["date"] = pd.to_datetime(df["date"])
    return df


def _occurrence_hashes(df: pd.DataFrame, cols: list[str]) -> list[str]:
    """Hash each row on its key fields plus how many times that key has appeared so far.

    Two identical payments in one statement get different hashes (occurrence 0 and 1),
    while the same payment in two overlapping statements gets the same hash, so it is
    counted once when both files are uploaded.
    """
    seen: dict[tuple, int] = {}
    out = []
    for key in df[cols].astype(str).itertuples(index=False, name=None):
        k = seen.get(key, 0)
        seen[key] = k + 1
        out.append(_hash(*key, k))
    return out


def parse_csv(file_bytes: bytes) -> pd.DataFrame:
    """Fallback for other apps: a CSV with date, description, amount and an optional direction column."""
    df = pd.read_csv(io.BytesIO(file_bytes))
    cols = {c.lower().strip(): c for c in df.columns}
    need = {"date", "description", "amount"}
    if not need.issubset(cols):
        raise ValueError("CSV needs columns: date, description, amount (and optionally direction)")
    out = pd.DataFrame({
        "date": pd.to_datetime(df[cols["date"]], dayfirst=True, errors="coerce"),
        "time": "",
        "narration": df[cols["description"]].astype(str),
        "amount": pd.to_numeric(df[cols["amount"]].astype(str).str.replace(r"[^\d.\-]", "", regex=True), errors="coerce"),
    })
    if "direction" in cols:
        out["direction"] = df[cols["direction"]].astype(str).str.lower().map(
            lambda v: "credit" if v.startswith("cr") else "debit")
    else:
        out["direction"] = out["amount"].map(lambda a: "credit" if a < 0 else "debit")
    out["amount"] = out["amount"].abs()
    out["payee"] = out["narration"].map(_payee)
    out["source_app"] = "CSV"
    out = out.dropna(subset=["date", "amount"]).reset_index(drop=True)
    out["txn_hash"] = _occurrence_hashes(out, ["date", "amount", "direction", "narration"])
    return out
