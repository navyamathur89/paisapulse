"""Signed-in endpoints, against a real Postgres (synthetic data only).

Uses TEST_DATABASE_URL (default: a local Postgres on port 5433). Skipped when no database is reachable.
"""
from __future__ import annotations

import os

import pytest

TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres@127.0.0.1:5433/paisapulse_test")

psycopg = pytest.importorskip("psycopg")
try:
    psycopg.connect(TEST_DB, connect_timeout=3).close()
except Exception:  # pragma: no cover
    pytest.skip("no test database reachable", allow_module_level=True)

from fastapi import Header  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from api import db  # noqa: E402
from api.auth import current_sub  # noqa: E402
from api.main import app  # noqa: E402
from tests import synthetic as syn  # noqa: E402

TABLES = ["users", "transactions", "category_overrides", "budgets"]


@pytest.fixture(autouse=True)
def database(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", TEST_DB)
    db.init_schema()
    with psycopg.connect(TEST_DB) as conn:
        conn.execute("TRUNCATE " + ", ".join(TABLES) + " RESTART IDENTITY CASCADE")

    # "Bearer alice" -> sub "alice"; no header -> 401 from the real dependency.
    def override(authorization: str | None = Header(default=None)):
        if not authorization or not authorization.startswith("Bearer "):
            return current_sub(authorization)
        return "google|" + authorization[7:]

    app.dependency_overrides[current_sub] = override
    yield
    app.dependency_overrides.clear()


client = TestClient(app)
ALICE = {"Authorization": "Bearer alice"}
BOB = {"Authorization": "Bearer bob"}


def counts(sub_filter: str | None = None) -> dict[str, int]:
    with psycopg.connect(TEST_DB) as conn:
        if sub_filter is None:
            return {t: conn.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in TABLES}
        uid = conn.execute("SELECT id FROM users WHERE google_sub = %s", (sub_filter,)).fetchone()
        if not uid:
            return {t: 0 for t in TABLES}
        return {t: conn.execute(f"SELECT count(*) FROM {t} WHERE {'id' if t == 'users' else 'user_id'} = %s",
                                (uid[0],)).fetchone()[0] for t in TABLES}


def parsed(n=12):
    r = client.post("/parse", files=[("files", ("s.pdf", syn.gpay_pdf(syn.gpay_rows(n)), "application/pdf"))])
    assert r.status_code == 200, r.text
    return r.json()["transactions"]


def fill(headers, n=12):
    client.get("/me", headers=headers)
    client.put("/me/overrides", json={"overrides": {"swiggy": "Other"}}, headers=headers)
    client.put("/me/budgets", json={"budgets": {"Food delivery": 3000}}, headers=headers)
    assert client.post("/me/statements", json={"transactions": parsed(n)}, headers=headers).status_code == 200


# ------------------------------------------------------------------ auth

def test_needs_sign_in():
    for method, path in [("get", "/me"), ("get", "/me/overrides"), ("put", "/me/budgets"),
                         ("post", "/me/statements"), ("get", "/me/transactions"), ("delete", "/me")]:
        r = getattr(client, method)(path)
        assert r.status_code == 401, path
        assert r.json()["error"]["code"] == "signed_out"


def test_first_call_creates_the_account_once():
    assert client.get("/me", headers=ALICE).json() == {"is_new_user": True}
    assert client.get("/me", headers=ALICE).json() == {"is_new_user": False}
    assert counts()["users"] == 1


def test_no_personal_columns_in_the_schema():
    with psycopg.connect(TEST_DB) as conn:
        cols = {r[0] for r in conn.execute(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public'").fetchall()}
    assert not cols & {"email", "name", "picture", "account_number", "upi_id", "phone"}
    assert {"google_sub", "txn_hash", "merchant", "monthly_limit"} <= cols


# ------------------------------------------------------------------ data

def test_overrides_round_trip_and_validation():
    r = client.put("/me/overrides", json={"overrides": {"ramesh yadav": "Food & dining"}}, headers=ALICE)
    assert r.status_code == 200
    assert client.get("/me/overrides", headers=ALICE).json() == {"overrides": {"ramesh yadav": "Food & dining"}}
    bad = client.put("/me/overrides", json={"overrides": {"x": "Snacks"}}, headers=ALICE)
    assert bad.status_code == 422 and bad.json()["error"]["code"] == "unknown_category"


def test_budgets_round_trip_and_validation():
    client.put("/me/budgets", json={"budgets": {"Food delivery": 3000, "Shopping": 2000}}, headers=ALICE)
    client.put("/me/budgets", json={"budgets": {"Food delivery": 3500}}, headers=ALICE)  # replaces the set
    assert client.get("/me/budgets", headers=ALICE).json() == {"budgets": {"Food delivery": 3500}}
    assert client.put("/me/budgets", json={"budgets": {"Food delivery": 0}}, headers=ALICE).status_code == 422
    assert client.put("/me/budgets", json={"budgets": {"Snacks": 10}}, headers=ALICE).status_code == 422


def test_statements_saved_once_and_read_by_month():
    txns = parsed(40)
    first = client.post("/me/statements", json={"transactions": txns}, headers=ALICE).json()
    again = client.post("/me/statements", json={"transactions": txns}, headers=ALICE).json()
    assert first == {"saved": 40, "already_saved": 0}
    assert again == {"saved": 0, "already_saved": 40}

    all_ = client.get("/me/transactions", headers=ALICE).json()
    assert len(all_["transactions"]) == 40
    assert all_["months"] == sorted({t["date"][:7] for t in txns}, reverse=True)
    sept = client.get("/me/transactions?month=2026-09", headers=ALICE).json()["transactions"]
    assert sept and all(t["date"].startswith("2026-09") for t in sept)
    assert {"merchant", "txn_hash", "amount"} <= set(sept[0])
    assert client.get("/me/transactions?month=Sept", headers=ALICE).status_code == 422


def test_users_only_see_their_own_data():
    fill(ALICE)
    client.get("/me", headers=BOB)
    assert client.get("/me/transactions", headers=BOB).json()["transactions"] == []
    assert client.get("/me/overrides", headers=BOB).json() == {"overrides": {}}
    assert client.get("/me/budgets", headers=BOB).json() == {"budgets": {}}


# ------------------------------------------------------------------ privacy

def test_delete_me_removes_every_row_for_that_user_only():
    fill(ALICE)
    fill(BOB, n=5)
    assert all(v > 0 for v in counts("google|alice").values())
    bob_before = counts("google|bob")

    r = client.delete("/me", headers=ALICE)
    assert r.status_code == 200 and r.json() == {"deleted": True}
    assert counts("google|alice") == {t: 0 for t in TABLES}
    assert counts("google|bob") == bob_before
    with psycopg.connect(TEST_DB) as conn:  # nothing orphaned anywhere
        for t in TABLES[1:]:
            assert conn.execute(f"SELECT count(*) FROM {t} WHERE user_id NOT IN (SELECT id FROM users)").fetchone()[0] == 0


def test_guest_endpoints_write_nothing_to_the_database():
    fill(BOB)  # some existing data, to make sure nothing changes
    before = counts()
    txns = parsed(30)
    client.post("/parse", files=[("files", ("x.csv", syn.csv_bytes(5), "text/csv"))])
    client.post("/parse", files=[("files", ("bad.pdf", syn.image_only_pdf(), "application/pdf"))])
    client.post("/categorize", json={"transactions": txns, "overrides": {"swiggy": "Other"}})
    client.get("/demo")
    assert counts() == before


# ------------------------------------------------------------------ the real token check

def test_test_tokens_work_only_outside_production(monkeypatch):
    app.dependency_overrides.clear()
    monkeypatch.setenv("PP_TEST_AUTH_SECRET", "s3cret")
    assert client.get("/me", headers={"Authorization": "Bearer test:s3cret:carol"}).status_code == 200
    assert client.get("/me", headers={"Authorization": "Bearer test:wrong:carol"}).status_code in (401, 503)
    monkeypatch.setenv("PP_ENV", "production")
    assert client.get("/me", headers={"Authorization": "Bearer test:s3cret:carol"}).status_code in (401, 503)


def test_garbage_google_token_is_refused(monkeypatch):
    app.dependency_overrides.clear()
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client.apps.googleusercontent.com")
    r = client.get("/me", headers={"Authorization": "Bearer not-a-real-token"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "signed_out"


def test_accounts_off_without_a_database(monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    r = client.get("/me", headers=ALICE)
    assert r.status_code == 503 and r.json()["error"]["code"] == "accounts_off"
