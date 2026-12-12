"""Rule-based categories. A user's fixes are remembered per merchant and win over the rules."""
from __future__ import annotations

import re

import pandas as pd

CATEGORIES = [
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
]
MONEY_IN = "Money in"

# Payments of this size or less to a person's name are usually autos, chai or street food,
# not money sent to friends. Interviewees said bare names make their history hard to read.
SMALL_P2P_LIMIT = 150

# Checked in this order, so "Swiggy Instamart" is quick commerce before "Swiggy" is food delivery.
# Some merchants appear under their company name (Bundl = Swiggy, Roppen = Rapido, Hardcastle = McDonald's).
RULES: dict[str, list[str]] = {
    "Quick commerce": ["blinkit", "zepto", "instamart", "bigbasket", "bbnow", "dunzo", "flipkart minutes", "swish"],
    "Food delivery": ["swiggy", "bundl technologies", "zomato", "eatsure", "box8", "faasos", "behrouz",
                      "ovenstory", "magicpin"],
    "Food & dining": ["cafe", "canteen", "restaurant", "dominos", "domino", "mcdonald", "mc donald", "hardcastle",
                      "kfc", "popeyes", "starbucks", "chaayos", "chai", "tea", "coffee", "burger", "pizza", "subway",
                      "haldiram", "bakery", "theobroma", "dhaba", "food", "momos", "vendiman", "kitchen"],
    "Cabs & travel": ["uber", "ola", "rapido", "roppen", "namma yatri", "blusmart", "auto", "metro", "irctc",
                      "redbus"],
    "Shopping": ["amazon", "flipkart", "myntra", "meesho", "ajio", "nykaa", "decathlon", "dmart", "reliance",
                 "croma", "tata cliq", "lenskart", "westside", "zara", "h&m"],
    "Entertainment": ["pvr", "inox", "bookmyshow", "district", "cinepolis", "steam", "playstation"],
    "Subscriptions": ["netflix", "spotify", "hotstar", "jiocinema", "prime video", "youtube", "apple",
                      "google play", "chatgpt", "openai", "linkedin", "notion", "canva"],
    "Bills & recharges": ["airtel", "jio", "vodafone", " vi ", "recharge", "electricity", "bescom", "mahavitaran",
                          "adani", "tata power", "broadband", "act fibernet", "gas", "bill paid", "dth", "fastag"],
}

_BUSINESS_HINTS = re.compile(
    r"\b(pvt|ltd|limited|private|llp|store|stores|mart|enterprises|services|traders|solutions|"
    r"technologies|india|payments|online|retail|shop|hotel|medical|pharma|general)\b",
    re.I,
)


_RULE_RES = {
    cat: re.compile(r"\b(?:" + "|".join(re.escape(w.strip()) for w in words) + r")s?\b", re.I)
    for cat, words in RULES.items()
}


def rule_category(payee: str, narration: str = "", amount: float | None = None) -> str:
    text = f"{payee} {narration}"
    for cat, rx in _RULE_RES.items():
        if rx.search(text):
            return cat
    # Looks like a person's name: 1 to 4 alphabetic words and no business words.
    words = payee.split()
    if 1 <= len(words) <= 4 and all(w.replace(".", "").isalpha() for w in words) and not _BUSINESS_HINTS.search(payee):
        if amount is not None and amount <= SMALL_P2P_LIMIT:
            return "Small payments to people"
        return "Transfers to people"
    return "Other"


def normalize_merchant(payee: str) -> str:
    p = re.sub(r"[^a-z0-9 ]", " ", payee.lower())
    return re.sub(r"\s+", " ", p).strip()


def categorize(df: pd.DataFrame, overrides: dict[str, str] | None = None) -> pd.DataFrame:
    """Add merchant, category and category_source ('rule' or 'user') columns."""
    overrides = overrides or {}
    df = df.copy()
    df["merchant"] = df["payee"].map(normalize_merchant)
    cats, sources = [], []
    for r in df.itertuples():
        if r.direction == "credit":
            cats.append(MONEY_IN)
            sources.append("rule")
        elif r.merchant in overrides:
            cats.append(overrides[r.merchant])
            sources.append("user")
        else:
            cats.append(rule_category(r.payee, r.narration, r.amount))
            sources.append("rule")
    df["category"] = cats
    df["category_source"] = sources
    return df
