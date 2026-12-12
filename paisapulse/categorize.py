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
    "Subscriptions",
    "Bills & recharges",
    "Transfers to people",
    "Other",
]
MONEY_IN = "Money in"

RULES: dict[str, list[str]] = {
    "Food delivery": ["swiggy", "zomato", "eatsure", "box8", "faasos", "behrouz", "ovenstory", "magicpin"],
    "Quick commerce": ["blinkit", "zepto", "instamart", "bigbasket", "bbnow", "dunzo", "flipkart minutes", "swish"],
    "Food & dining": ["cafe", "canteen", "restaurant", "dominos", "domino", "mcdonald", "kfc", "starbucks",
                      "chaayos", "chai", "burger", "pizza", "subway", "haldiram", "bakery", "dhaba", "food"],
    "Cabs & travel": ["uber", "ola", "rapido", "namma yatri", "blusmart", "auto", "metro", "irctc", "redbus"],
    "Shopping": ["amazon", "flipkart", "myntra", "meesho", "ajio", "nykaa", "decathlon", "dmart", "reliance",
                 "croma", "tata cliq", "lenskart"],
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


def rule_category(payee: str, narration: str = "") -> str:
    text = f"{payee} {narration}"
    for cat, rx in _RULE_RES.items():
        if rx.search(text):
            return cat
    # Looks like a person's name: 1 to 4 alphabetic words and no business words.
    words = payee.split()
    if 1 <= len(words) <= 4 and all(w.replace(".", "").isalpha() for w in words) and not _BUSINESS_HINTS.search(payee):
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
            cats.append(rule_category(r.payee, r.narration))
            sources.append("rule")
    df["category"] = cats
    df["category_source"] = sources
    return df
