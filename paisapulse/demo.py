"""Made-up transactions for demo mode. No real person's data is used."""
from __future__ import annotations

import random
from datetime import date, timedelta

import pandas as pd

from .parsers import _occurrence_hashes

# (payee, typical amount range in ₹, average times per month)
DEBITS = [
    ("Swiggy", (180, 520), 7),
    ("Zomato", (200, 600), 4),
    ("Blinkit", (90, 450), 5),
    ("Zepto", (80, 380), 3),
    ("College Canteen", (40, 150), 14),
    ("Chaayos", (120, 260), 3),
    ("Rapido", (45, 160), 8),
    ("Uber India", (150, 420), 3),
    ("Amazon", (300, 1800), 1.5),
    ("Myntra", (500, 2200), 0.7),
    ("Spotify", (119, 119), 1),
    ("Netflix", (199, 199), 1),
    ("Airtel Prepaid Recharge", (299, 299), 1),
    ("Rohan Mehta", (100, 800), 2),
    ("Sneha Kulkarni", (150, 600), 1.5),
    ("Shree Ganesh General Stores", (60, 300), 3),
    ("Mumbai Metro One", (30, 60), 6),
]
CREDITS = [("Mom", (4000, 6000), 1), ("Aditya Rao", (200, 700), 1)]


def demo_transactions(months: int = 2, seed: int = 7, end: date | None = None) -> pd.DataFrame:
    rng = random.Random(seed)
    end = end or date(2026, 11, 30)
    start = end - timedelta(days=30 * months - 1)
    days = (end - start).days + 1
    rows = []
    for payee, (lo, hi), per_month in DEBITS + CREDITS:
        n = max(1, round(per_month * months * rng.uniform(0.8, 1.2)))
        direction = "credit" if (payee, (lo, hi), per_month) in CREDITS else "debit"
        for _ in range(n):
            d = start + timedelta(days=rng.randrange(days))
            amt = lo if lo == hi else round(rng.uniform(lo, hi))
            hour = rng.choice([9, 11, 13, 14, 17, 20, 21, 22, 23])
            rows.append({
                "date": pd.Timestamp(d),
                "time": f"{hour % 12 or 12}:{rng.randrange(60):02d} {'am' if hour < 12 else 'pm'}",
                "payee": payee,
                "direction": direction,
                "amount": float(amt),
                "narration": ("Received from " if direction == "credit" else "Paid to ") + payee,
                "source_app": "Demo",
            })
    df = pd.DataFrame(rows).sort_values("date").reset_index(drop=True)
    df["txn_hash"] = _occurrence_hashes(df, ["date", "time", "amount", "direction", "narration"])
    return df
