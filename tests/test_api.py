"""API tests on synthetic statements (no real data)."""
from __future__ import annotations

import builtins
import os
import tempfile
import time

import pytest
from fastapi.testclient import TestClient

from api.buckets import bucket
from api.main import MAX_FILE_BYTES, app
from tests import synthetic as syn

client = TestClient(app)


def post_files(*files, password=None):
    parts = [("files", f) for f in files]
    data = {"password": password} if password is not None else {}
    return client.post("/parse", files=parts, data=data)


def pdf(name="statement.pdf", content=b""):
    return (name, content, "application/pdf")


# ------------------------------------------------------------------ /parse, happy paths

def test_parse_gpay_matches_header_totals():
    rows = syn.gpay_rows(40)
    r = post_files(pdf(content=syn.gpay_pdf(rows)))
    assert r.status_code == 200, r.text
    body = r.json()
    s = body["summary"]
    sent = round(sum(a for _, _, d, a in rows if not d.startswith("Received")), 2)
    recv = round(sum(a for _, _, d, a in rows if d.startswith("Received")), 2)
    assert s["count"] == 40
    assert s["money_out"] == sent and s["money_in"] == recv
    assert s["source"] == "Google Pay"
    assert s["date_from"] == "2026-09-01"
    assert body["files"][0]["status"] == "success"
    assert body["files"][0]["txn_count_bucket"] == "26-100"
    t = body["transactions"][0]
    assert set(t) >= {"date", "time", "payee", "direction", "amount", "narration", "source_app", "txn_hash"}


def test_parse_phonepe():
    r = post_files(pdf(content=syn.phonepe_pdf()))
    assert r.status_code == 200, r.text
    s = r.json()["summary"]
    assert s["source"] == "PhonePe" and s["count"] == 3
    assert s["money_out"] == 307.0 and s["money_in"] == 1500.5


def test_parse_csv():
    r = post_files(("other.csv", syn.csv_bytes(3), "text/csv"))
    assert r.status_code == 200, r.text
    assert r.json()["summary"]["source"] == "CSV"
    assert r.json()["summary"]["count"] == 3


def test_parse_password_protected():
    locked = syn.encrypt(syn.gpay_pdf(syn.gpay_rows(5)), "secret")
    r = post_files(pdf(content=locked), password="secret")
    assert r.status_code == 200, r.text
    assert r.json()["summary"]["count"] == 5


# ------------------------------------------------------------------ duplicates

def test_duplicate_upload_counted_once():
    one = syn.gpay_pdf(syn.gpay_rows(20))
    r = post_files(pdf("a.pdf", one), pdf("b.pdf", one))
    assert r.status_code == 200, r.text
    s = r.json()["summary"]
    assert s["count"] == 20 and s["duplicates_removed"] == 20


def test_overlapping_statements_counted_once():
    rows = syn.gpay_rows(30)
    first, second = syn.gpay_pdf(rows[:20]), syn.gpay_pdf(rows[10:])
    r = post_files(pdf("a.pdf", first), pdf("b.pdf", second))
    assert r.status_code == 200, r.text
    assert r.json()["summary"]["count"] == 30
    assert r.json()["summary"]["duplicates_removed"] == 10


# ------------------------------------------------------------------ /parse, errors

@pytest.mark.parametrize("password,code", [(None, "password_needed"), ("wrong", "wrong_password")])
def test_wrong_or_missing_password(password, code):
    locked = syn.encrypt(syn.gpay_pdf(syn.gpay_rows(5)), "secret")
    r = post_files(pdf(content=locked), password=password)
    assert r.status_code == 422
    err = r.json()["error"]
    assert err["code"] == code
    assert err["message"] and err["next_step"]


def test_empty_file():
    r = post_files(pdf(content=b""))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "empty_file"


def test_image_only_pdf():
    r = post_files(pdf(content=syn.image_only_pdf()))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "image_only"


def test_paytm_gets_its_own_message():
    r = post_files(pdf(content=syn.paytm_pdf()))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "paytm"


def test_unsupported_app():
    r = post_files(pdf(content=syn.unknown_text_pdf()))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "unsupported_app"


def test_bad_csv_columns():
    r = post_files(("x.csv", b"when,what\n1,2\n", "text/csv"))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "bad_csv"


def test_unsupported_file_type():
    r = post_files(("notes.txt", b"hello", "text/plain"))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "unsupported_type"


def test_file_over_10_mb():
    big = b"%PDF-1.4\n" + b"0" * (MAX_FILE_BYTES + 10)
    r = post_files(pdf(content=big))
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "too_large"


def test_too_many_files():
    one = syn.gpay_pdf(syn.gpay_rows(2))
    r = post_files(*[pdf(f"{i}.pdf", one) for i in range(6)])
    assert r.status_code == 400


def test_one_good_file_one_bad_file():
    r = post_files(pdf("good.pdf", syn.phonepe_pdf()), pdf("bad.pdf", syn.image_only_pdf()))
    assert r.status_code == 200
    files = r.json()["files"]
    assert [f["status"] for f in files] == ["success", "error"]
    assert files[1]["error"]["code"] == "image_only"


def test_no_files():
    r = client.post("/parse", data={"password": ""}, files={"other": ("x", b"y")})
    assert r.status_code == 400


# ------------------------------------------------------------------ privacy: nothing touches disk

@pytest.fixture
def no_disk_writes(monkeypatch):
    """Fail the test if anything creates a temp file or opens a file for writing."""
    def refuse(*a, **k):
        raise AssertionError("tried to write to disk")

    for name in ("TemporaryFile", "NamedTemporaryFile", "mkstemp", "mkdtemp"):
        monkeypatch.setattr(tempfile, name, refuse)
    real_open = builtins.open

    def guarded_open(file, mode="r", *a, **k):
        if any(c in mode for c in "wax+"):
            raise AssertionError(f"tried to open {file!r} for writing")
        return real_open(file, mode, *a, **k)

    monkeypatch.setattr(builtins, "open", guarded_open)
    before = set(os.listdir(tempfile.gettempdir())), set(os.listdir(os.getcwd()))
    yield
    after = set(os.listdir(tempfile.gettempdir())), set(os.listdir(os.getcwd()))
    assert after == before, "files appeared on disk during the request"


def test_guard_catches_a_spool_rollover(no_disk_writes):
    """Sanity check: the guard really fires when a spooled upload rolls over to disk."""
    f = tempfile.SpooledTemporaryFile(max_size=10)
    with pytest.raises(AssertionError):
        f.write(b"x" * 100)


def test_parse_writes_nothing_to_disk(no_disk_writes):
    big_csv = syn.csv_bytes(120_000)  # ~3.5 MB: past Starlette's default 1 MB spool limit
    assert len(big_csv) > 2 * 1024 * 1024
    r = post_files(pdf(content=syn.gpay_pdf(syn.gpay_rows(30))), ("big.csv", big_csv, "text/csv"))
    assert r.status_code == 200, r.text
    assert r.json()["summary"]["count"] > 30


# ------------------------------------------------------------------ speed

def test_225_transactions_under_3_seconds():
    data = syn.gpay_pdf(syn.gpay_rows(225))
    started = time.perf_counter()
    r = post_files(pdf(content=data))
    took = time.perf_counter() - started
    assert r.status_code == 200
    assert r.json()["summary"]["count"] == 225
    assert took < 3, f"took {took:.2f}s"


# ------------------------------------------------------------------ /categorize

def _parsed():
    return post_files(pdf(content=syn.phonepe_pdf())).json()["transactions"]


def test_categorize_rules_and_money_in():
    r = client.post("/categorize", json={"transactions": _parsed(), "overrides": {}})
    assert r.status_code == 200, r.text
    by_payee = {t["payee"]: t for t in r.json()["transactions"]}
    assert by_payee["SWIGGY"]["category"] == "Food delivery"
    assert by_payee["Rahul Sharma"]["category"] == "Money in"
    assert all(t["category_source"] == "rule" for t in by_payee.values())
    assert len(r.json()["categories"]) == 11


def test_categorize_override_applies_to_merchant():
    r = client.post("/categorize", json={"transactions": _parsed(), "overrides": {"rapido": "Other"}})
    rapido = [t for t in r.json()["transactions"] if t["merchant"] == "rapido"]
    assert rapido and all(t["category"] == "Other" and t["category_source"] == "user" for t in rapido)


def test_categorize_unknown_category():
    r = client.post("/categorize", json={"transactions": _parsed(), "overrides": {"rapido": "Snacks"}})
    assert r.status_code == 422


def test_categorize_empty():
    r = client.post("/categorize", json={"transactions": [], "overrides": {}})
    assert r.status_code == 200 and r.json()["transactions"] == []


# ------------------------------------------------------------------ /demo, buckets, CORS

def test_demo():
    r = client.get("/demo")
    assert r.status_code == 200
    body = r.json()
    assert body["summary"]["source"] == "Demo"
    assert body["summary"]["count"] == len(body["transactions"]) > 50
    assert {t["category"] for t in body["transactions"]} >= {"Food delivery", "Money in"}


@pytest.mark.parametrize("n,label", [
    (0, "0"), (1, "1-25"), (5, "1-25"), (25, "1-25"), (26, "26-100"), (100, "26-100"), (101, "101-250"),
    (225, "101-250"), (250, "101-250"), (251, "251-500"), (500, "251-500"), (501, "500+"), (10_000, "500+"),
])
def test_bucket_boundaries(n, label):
    # Same thresholds as web/src/lib/analytics.ts bucket(); keep the two in step.
    assert bucket(n) == label


def test_cors_allows_only_the_frontend():
    ok = client.options("/demo", headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    bad = client.options("/demo", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in bad.headers
