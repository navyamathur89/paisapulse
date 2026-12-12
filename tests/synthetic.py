"""Synthetic statement files for tests, built in memory. Names, IDs and amounts are made up."""
from __future__ import annotations

import io
import random
from datetime import date, timedelta

from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

PAYEES = ["Swiggy", "Zomato", "Blinkit", "College Canteen", "Rapido", "Uber India", "Amazon",
          "Ramesh Yadav", "Anita Patil", "Chaayos", "Mumbai Metro One", "Spotify"]


def _pdf(lines: list[str]) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 800
    for line in lines:
        if y < 60:
            c.showPage()
            y = 800
        c.drawString(40, y, line)
        y -= 14
    c.save()
    return buf.getvalue()


def gpay_rows(n: int, start: date = date(2026, 9, 1), seed: int = 1) -> list[tuple]:
    """(date, time, details, amount) rows, every 7th one money in."""
    rng = random.Random(seed)
    rows = []
    for i in range(n):
        d = start + timedelta(days=i % 90)
        t = f"{rng.randint(1, 12):02d}:{rng.randint(0, 59):02d} {'AM' if i % 2 else 'PM'}"
        if i % 7 == 6:
            rows.append((d, t, f"Received from {rng.choice(['Test Parent', 'Test Friend'])}", rng.randint(200, 3000)))
        else:
            rows.append((d, t, f"Paid to {rng.choice(PAYEES)}", round(rng.uniform(20, 900), 2)))
    return rows


def gpay_pdf(rows: list[tuple]) -> bytes:
    sent = sum(a for _, _, det, a in rows if not det.startswith("Received"))
    recv = sum(a for _, _, det, a in rows if det.startswith("Received"))
    lines = ["Transaction statement", "Transaction statement period Sent Received",
             f"01 September 2026 - 30 November 2026 Rs.{sent:,.2f} Rs.{recv:,.2f}",
             "Date & time Transaction details Amount"]
    for d, t, det, a in rows:
        lines += [f"{d.strftime('%d %b, %Y')} {det} Rs.{a:,.2f}",
                  f"{t} UPI Transaction ID: {abs(hash((d, t, det, a))) % 10**12:012d}",
                  "Paid by Test Bank 0000"]
    return _pdf(lines)


def phonepe_pdf() -> bytes:
    return _pdf([
        "Transaction Statement for 98XXXXXX10", "Nov 01, 2026 - Nov 30, 2026",
        "Date Transaction Details Type Amount",
        "Nov 30, 2026 Paid to SWIGGY DEBIT Rs.245", "10:15 am Transaction ID T1",
        "Nov 29, 2026 Received from Rahul Sharma CREDIT Rs.1,500.50", "08:02 pm Transaction ID T2",
        "Nov 29, 2026 Paid to Rapido DEBIT Rs.62", "07:40 pm Transaction ID T3",
    ])


def paytm_pdf() -> bytes:
    return _pdf(["TEST NAME", "Paytm Statement for Total Money Paid Total Money Received",
                 "12 NOV'26 - 11 DEC'26 - Rs.1,000 + Rs.2,000", "Date & Time Transaction Details Amount",
                 "11 Dec 10:00 AM Paid to Test Shop - Rs.100"])


def unknown_text_pdf() -> bytes:
    return _pdf(["Monthly newsletter", "Nothing here looks like a payment."])


def image_only_pdf() -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.rect(100, 100, 300, 400, fill=1)  # a drawing, no text layer
    c.save()
    return buf.getvalue()


def encrypt(pdf: bytes, password: str) -> bytes:
    w = PdfWriter(clone_from=PdfReader(io.BytesIO(pdf)))
    w.encrypt(password)
    out = io.BytesIO()
    w.write(out)
    return out.getvalue()


def csv_bytes(n: int = 3) -> bytes:
    lines = ["date,description,amount,direction"]
    for i in range(n):
        lines.append(f"{(i % 28) + 1:02d}/11/2026,Paid to Test Shop {i % 50},{(i % 400) + 10}.00,debit")
    return ("\n".join(lines) + "\n").encode()
