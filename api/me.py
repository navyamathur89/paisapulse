"""Signed-in endpoints. Every query is scoped to the caller's own user id."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from paisapulse.categorize import CATEGORIES, normalize_merchant

from .auth import current_sub
from .db import ensure_user, get_conn

router = APIRouter(prefix="/me")

Sub = Annotated[str, Depends(current_sub)]
Conn = Annotated[object, Depends(get_conn)]

_BAD_CATEGORY = {
    "code": "unknown_category",
    "message": "One of those categories isn't one we know.",
    "next_step": "Pick from the list in the app.",
}


@router.get("")
def me(sub: Sub, conn: Conn):
    """Creates the account on first call. Returns no personal data: there isn't any."""
    _, created = ensure_user(conn, sub)
    return {"is_new_user": created}


# ------------------------------------------------------------------ category fixes

class OverridesIn(BaseModel):
    overrides: dict[Annotated[str, Field(max_length=200)], str] = Field(max_length=5000)


@router.get("/overrides")
def get_overrides(sub: Sub, conn: Conn):
    uid, _ = ensure_user(conn, sub)
    rows = conn.execute("SELECT merchant, category FROM category_overrides WHERE user_id = %s", (uid,)).fetchall()
    return {"overrides": {m: c for m, c in rows}}


@router.put("/overrides")
def put_overrides(body: OverridesIn, sub: Sub, conn: Conn):
    """Replaces the user's fixes with this set."""
    if any(c not in CATEGORIES for c in body.overrides.values()):
        raise HTTPException(status_code=422, detail=_BAD_CATEGORY)
    uid, _ = ensure_user(conn, sub)
    conn.execute("DELETE FROM category_overrides WHERE user_id = %s", (uid,))
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO category_overrides (user_id, merchant, category) VALUES (%s, %s, %s)",
            [(uid, m, c) for m, c in body.overrides.items()],
        )
    return {"overrides": body.overrides}


# ------------------------------------------------------------------ budgets

class BudgetsIn(BaseModel):
    budgets: dict[str, Annotated[int, Field(gt=0, le=100_000_000)]]


@router.get("/budgets")
def get_budgets(sub: Sub, conn: Conn):
    uid, _ = ensure_user(conn, sub)
    rows = conn.execute("SELECT category, monthly_limit FROM budgets WHERE user_id = %s", (uid,)).fetchall()
    return {"budgets": {c: int(v) for c, v in rows}}


@router.put("/budgets")
def put_budgets(body: BudgetsIn, sub: Sub, conn: Conn):
    """Replaces the user's budgets with this set."""
    if any(c not in CATEGORIES for c in body.budgets):
        raise HTTPException(status_code=422, detail=_BAD_CATEGORY)
    uid, _ = ensure_user(conn, sub)
    conn.execute("DELETE FROM budgets WHERE user_id = %s", (uid,))
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO budgets (user_id, category, monthly_limit) VALUES (%s, %s, %s)",
            [(uid, c, v) for c, v in body.budgets.items()],
        )
    return {"budgets": body.budgets}


# ------------------------------------------------------------------ transactions

class SavedTxn(BaseModel):
    date: Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    time: Annotated[str, Field(max_length=20)] = ""
    payee: Annotated[str, Field(min_length=1, max_length=200)]
    direction: Annotated[str, Field(pattern=r"^(debit|credit)$")]
    amount: Annotated[float, Field(ge=0, le=100_000_000)]
    narration: Annotated[str, Field(max_length=300)] = ""
    source_app: Annotated[str, Field(max_length=30)] = ""
    txn_hash: Annotated[str, Field(min_length=8, max_length=64)]


class StatementIn(BaseModel):
    transactions: list[SavedTxn] = Field(max_length=20000)


@router.post("/statements")
def save_statement(body: StatementIn, sub: Sub, conn: Conn):
    """Saves parsed transactions (never the file). The same txn_hash is stored once per user."""
    uid, _ = ensure_user(conn, sub)
    rows = [
        (uid, t.txn_hash, t.date, t.time, t.payee, normalize_merchant(t.payee), t.direction, round(t.amount, 2),
         t.narration, t.source_app)
        for t in body.transactions
    ]
    before = conn.execute("SELECT count(*) FROM transactions WHERE user_id = %s", (uid,)).fetchone()[0]
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO transactions (user_id, txn_hash, date, time, payee, merchant, direction, amount, narration, "
            "source_app) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) ON CONFLICT (user_id, txn_hash) DO NOTHING",
            rows,
        )
    after = conn.execute("SELECT count(*) FROM transactions WHERE user_id = %s", (uid,)).fetchone()[0]
    return {"saved": after - before, "already_saved": len(rows) - (after - before)}


@router.get("/transactions")
def saved_transactions(
    sub: Sub,
    conn: Conn,
    month: Annotated[str | None, Query(pattern=r"^\d{4}-\d{2}$")] = None,
):
    """Saved transactions for one month (YYYY-MM), or all of them, plus the months on file."""
    uid, _ = ensure_user(conn, sub)
    sql = ("SELECT to_char(date, 'YYYY-MM-DD'), time, payee, merchant, direction, amount::float8, narration, "
           "source_app, txn_hash FROM transactions WHERE user_id = %s")
    args: list = [uid]
    if month:
        sql += " AND to_char(date, 'YYYY-MM') = %s"
        args.append(month)
    rows = conn.execute(sql + " ORDER BY date, id", args).fetchall()
    keys = ["date", "time", "payee", "merchant", "direction", "amount", "narration", "source_app", "txn_hash"]
    months = [r[0] for r in conn.execute(
        "SELECT DISTINCT to_char(date, 'YYYY-MM') AS m FROM transactions WHERE user_id = %s ORDER BY m DESC", (uid,)
    ).fetchall()]
    return {"transactions": [dict(zip(keys, r)) for r in rows], "months": months}


@router.delete("")
def delete_me(sub: Sub, conn: Conn):
    """Deletes the user and, by cascade, every row that belongs to them."""
    conn.execute("DELETE FROM users WHERE google_sub = %s", (sub,))
    return {"deleted": True}

