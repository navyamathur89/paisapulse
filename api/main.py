"""PaisaPulse API.

Guests use only /parse, /categorize and /demo. Uploaded files are read in memory and
discarded: nothing is written to disk, nothing is logged from a statement.
"""
from __future__ import annotations

import os
import time
from contextlib import asynccontextmanager
from typing import Literal

import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from fastapi.responses import JSONResponse
from pdfminer.pdfdocument import PDFPasswordIncorrect
from pydantic import BaseModel, Field
from starlette.formparsers import MultiPartParser

from paisapulse.categorize import CATEGORIES, categorize
from paisapulse.demo import demo_transactions
from paisapulse.parsers import parse_csv, parse_text, pdf_to_text, to_dataframe

from . import db
from .buckets import bucket
from .me import router as me_router

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_FILES = 5
# Multipart overhead (boundaries, headers, the password field) on top of the files.
MAX_REQUEST_BYTES = MAX_FILES * MAX_FILE_BYTES + 256 * 1024
SUPPORT_EMAIL = "navyamathur89@gmail.com"

# Privacy rule 1: Starlette spools each uploaded file to a temp file on disk once it passes
# 1 MB. Raise the spool limit above the largest request we accept, so an upload can never
# roll over to disk; requests above that size are refused before the body is read.
MultiPartParser.spool_max_size = MAX_REQUEST_BYTES + 1
MultiPartParser.max_part_size = 64 * 1024  # non-file fields (the password) stay small



@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.init_schema()  # no-op without DATABASE_URL (guest-only deployments)
    yield


app = FastAPI(title="PaisaPulse API", version="1.0.0", docs_url=None, redoc_url=None, lifespan=lifespan)


@app.exception_handler(HTTPException)
async def _http_error(_request: Request, exc: HTTPException):
    """Every error has the same shape: {"error": {code, message, next_step}}."""
    if isinstance(exc.detail, dict) and "code" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})
    return JSONResponse(status_code=exc.status_code, content={"error": {
        "code": "request", "message": "That request didn't work.", "next_step": "Try again."}})


@app.exception_handler(RequestValidationError)
async def _validation_error(_request: Request, _exc: RequestValidationError):
    # Deliberately no details: they can echo back statement data.
    return JSONResponse(status_code=422, content={"error": {
        "code": "invalid", "message": "Some of that data didn't look right.", "next_step": "Refresh and try again."}})


@app.exception_handler(Exception)
async def _unexpected(_request: Request, _exc: Exception):
    # Never log or return the exception text: it may contain statement data.
    return JSONResponse(status_code=500, content={"error": {
        "code": "server", "message": "Something went wrong on our side.", "next_step": "Try again in a minute."}})


_origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
if os.environ.get("PP_ENV") == "production":
    app.add_middleware(HTTPSRedirectMiddleware)


# ---------------------------------------------------------------- errors, in the brand voice

ERRORS: dict[str, tuple[str, str]] = {
    "password_needed": (
        "This PDF is locked with a password.",
        "Type the password in the PDF password box and try again.",
    ),
    "wrong_password": (
        "That password didn't open the file.",
        "Bank PDFs often use your date of birth or part of your phone number. "
        "Try again, or download a fresh copy without a password.",
    ),
    "image_only": (
        "This PDF looks like a scan, so there's no text for us to read.",
        "Download the statement again from Google Pay or PhonePe instead of taking a photo or screenshot.",
    ),
    "unsupported_app": (
        "We can read Google Pay and PhonePe statements for now.",
        "Export a CSV with date, description and amount columns, or try the sample data while we add more apps.",
    ),
    "paytm": (
        "This looks like a Paytm statement. We can read Google Pay and PhonePe for now.",
        "Export it as a CSV with date, description and amount columns, or try the sample data.",
    ),
    "bad_csv": (
        "This CSV is missing a column we need.",
        "It needs date, description and amount columns. A direction column (debit or credit) is optional.",
    ),
    "empty_file": ("This file is empty.", "Download the statement again and pick the new file."),
    "no_transactions": (
        "We read the file but didn't find any payments in it.",
        "Check the statement covers the months you wanted, then upload it again.",
    ),
    "too_large": ("That file is over 10 MB.", "Pick fewer months when you download the statement."),
    "unsupported_type": ("We can read PDF and CSV files only.", "Download the statement as a PDF and try again."),
    "unreadable": (
        "We couldn't open this file.",
        f"Try downloading it again. If it keeps happening, write to {SUPPORT_EMAIL}.",
    ),
}


def _err(code: str) -> dict:
    message, next_step = ERRORS[code]
    return {"code": code, "message": message, "next_step": next_step}


def _fail(status: int, code: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": _err(code)})


# ---------------------------------------------------------------- helpers

def _txn_records(df: pd.DataFrame) -> list[dict]:
    if df.empty:
        return []
    out = df.copy()
    out["date"] = pd.to_datetime(out["date"]).dt.strftime("%Y-%m-%d")
    out["time"] = out["time"].fillna("").astype(str)
    out["amount"] = out["amount"].astype(float).round(2)
    return out.to_dict(orient="records")


def _summary(df: pd.DataFrame, sources: list[str]) -> dict:
    debit = df[df["direction"] == "debit"]["amount"].sum()
    credit = df[df["direction"] == "credit"]["amount"].sum()
    dates = pd.to_datetime(df["date"])
    return {
        "count": int(len(df)),
        "date_from": dates.min().strftime("%Y-%m-%d"),
        "date_to": dates.max().strftime("%Y-%m-%d"),
        "money_out": round(float(debit), 2),
        "money_in": round(float(credit), 2),
        "source": " + ".join(dict.fromkeys(sources)),
    }


def _read_one(data: bytes, content_type: str, filename: str, password: str | None) -> tuple[pd.DataFrame, str]:
    """Parse one file in memory. Raises _ParseError(code) on a known problem."""
    if not data:
        raise _ParseError("empty_file")
    if len(data) > MAX_FILE_BYTES:
        raise _ParseError("too_large")
    is_pdf = data[:5] == b"%PDF-"
    is_csv = not is_pdf and (filename.lower().endswith(".csv") or content_type in ("text/csv", "application/vnd.ms-excel"))
    if is_csv:
        try:
            df = parse_csv(data)
        except ValueError:
            raise _ParseError("bad_csv") from None
        except Exception:
            raise _ParseError("unreadable") from None
        if df.empty:
            raise _ParseError("no_transactions")
        return df, "CSV"
    if not is_pdf:
        raise _ParseError("unsupported_type")
    try:
        text = pdf_to_text(data, password)
    except Exception as e:  # pdfplumber wraps pdfminer errors
        inner = e.args[0] if e.args else None
        if isinstance(e, PDFPasswordIncorrect) or isinstance(inner, PDFPasswordIncorrect):
            raise _ParseError("wrong_password" if password else "password_needed") from None
        raise _ParseError("unreadable") from None
    if not text.strip():
        raise _ParseError("image_only")
    rows, source = parse_text(text)
    if not rows:
        raise _ParseError("paytm" if "paytm" in text.lower() else "unsupported_app")
    return to_dataframe(rows), source


class _ParseError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


# ---------------------------------------------------------------- endpoints

@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/parse")
async def parse(request: Request):
    """PDF or CSV file(s) plus an optional password -> transactions and a summary. Never saves the file."""
    length = request.headers.get("content-length")
    if length is None:
        return _fail(411, "unreadable")
    if int(length) > MAX_REQUEST_BYTES:
        return _fail(413, "too_large")
    if not request.headers.get("content-type", "").startswith("multipart/form-data"):
        return _fail(415, "unsupported_type")

    form = await request.form(max_files=MAX_FILES, max_fields=4)
    try:
        password = form.get("password") or None
        if password is not None and not isinstance(password, str):
            password = None
        uploads = [v for k, v in form.multi_items() if k == "files" and not isinstance(v, str)]
        if not uploads:
            return _fail(400, "empty_file")

        frames, sources, files = [], [], []
        for i, up in enumerate(uploads):
            started = time.perf_counter()
            data = await up.read()
            try:
                df, source = _read_one(data, up.content_type or "", up.filename or "", password)
            except _ParseError as e:
                files.append({"index": i, "status": "error", "source_app": None, "txn_count": 0,
                              "txn_count_bucket": bucket(0),
                              "duration_ms": int((time.perf_counter() - started) * 1000), "error": _err(e.code)})
                continue
            finally:
                del data
            frames.append(df)
            sources.append(source)
            files.append({"index": i, "status": "success", "source_app": source, "txn_count": int(len(df)),
                          "txn_count_bucket": bucket(len(df)),
                          "duration_ms": int((time.perf_counter() - started) * 1000), "error": None})
    finally:
        await form.close()

    if not frames:
        first = next(f["error"] for f in files if f["error"])
        return JSONResponse(status_code=422, content={"error": first, "files": files})

    merged = pd.concat(frames, ignore_index=True)
    before = len(merged)
    merged = merged.drop_duplicates(subset="txn_hash").sort_values(["date"], kind="stable").reset_index(drop=True)
    return {
        "transactions": _txn_records(merged),
        "summary": {**_summary(merged, sources), "duplicates_removed": before - len(merged)},
        "files": files,
    }


class Txn(BaseModel):
    date: str
    time: str = ""
    payee: str
    direction: Literal["debit", "credit"]
    amount: float = Field(ge=0)
    narration: str = ""
    source_app: str = ""
    txn_hash: str


class CategorizeIn(BaseModel):
    transactions: list[Txn] = Field(max_length=20000)
    overrides: dict[str, str] = Field(default_factory=dict)


@app.post("/categorize")
def categorize_endpoint(body: CategorizeIn):
    """Transactions + the user's per-merchant fixes -> each transaction with category and category_source."""
    bad = sorted({c for c in body.overrides.values() if c not in CATEGORIES})
    if bad:
        raise HTTPException(status_code=422, detail={"code": "unknown_category",
                                                     "message": "One of those categories isn't one we know.",
                                                     "next_step": "Pick from the list in the app."})
    if not body.transactions:
        return {"transactions": [], "categories": CATEGORIES}
    df = pd.DataFrame([t.model_dump() for t in body.transactions])
    df = categorize(df, body.overrides)
    return {"transactions": df.to_dict(orient="records"), "categories": CATEGORIES}


@app.get("/demo")
def demo():
    """Made-up transactions for demo mode, already categorised."""
    df = categorize(demo_transactions())
    return {"transactions": _txn_records(df), "summary": _summary(df, ["Demo"]), "categories": CATEGORIES}


app.include_router(me_router)
