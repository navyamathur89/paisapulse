"""Postgres access for signed-in users. Guests never reach this module.

DATABASE_URL comes from the environment (Neon in production: keep `sslmode=require` in the URL).
Without it, the /me endpoints answer 503 and guest mode works as before.
"""
from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

from fastapi import HTTPException

SCHEMA = (Path(__file__).parent / "schema.sql").read_text()


def database_url() -> str | None:
    return os.environ.get("DATABASE_URL") or None


def connect():
    import psycopg

    url = database_url()
    if not url:
        raise HTTPException(status_code=503, detail={
            "code": "accounts_off",
            "message": "Saving your history isn't switched on here yet.",
            "next_step": "Use guest mode for now. Nothing is saved.",
        })
    return psycopg.connect(url, connect_timeout=10)


def init_schema() -> None:
    """Create the tables if they aren't there. Safe to run on every start."""
    if not database_url():
        return
    with connect() as conn:
        conn.execute(SCHEMA)


def get_conn() -> Iterator:
    """FastAPI dependency: one connection per request, committed if the request succeeds."""
    conn = connect()
    try:
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def ensure_user(conn, google_sub: str) -> tuple[int, bool]:
    """(user id, created just now?) for this Google sub."""
    row = conn.execute(
        "INSERT INTO users (google_sub) VALUES (%s) ON CONFLICT (google_sub) DO NOTHING RETURNING id",
        (google_sub,),
    ).fetchone()
    if row:
        return int(row[0]), True
    row = conn.execute("SELECT id FROM users WHERE google_sub = %s", (google_sub,)).fetchone()
    return int(row[0]), False
