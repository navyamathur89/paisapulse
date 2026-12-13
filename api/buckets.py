"""Count buckets for analytics events, so events never carry exact figures.

The web app uses the same thresholds (web/src/lib/analytics.ts, bucket()); tests/test_api.py
checks every boundary.
"""

BUCKETS = [(0, "0"), (25, "1-25"), (100, "26-100"), (250, "101-250"), (500, "251-500")]


def bucket(n: int) -> str:
    for limit, label in BUCKETS:
        if n <= limit:
            return label
    return "500+"
