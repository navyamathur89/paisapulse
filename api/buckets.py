"""Count buckets for analytics, identical to paisapulse.analytics.bucket().

paisapulse/analytics.py imports Streamlit at module level, so the API keeps its own copy of the
thresholds instead of pulling Streamlit into the API build. tests/test_api.py checks the two
agree on every boundary.
"""

BUCKETS = [(0, "0"), (25, "1-25"), (100, "26-100"), (250, "101-250"), (500, "251-500")]


def bucket(n: int) -> str:
    for limit, label in BUCKETS:
        if n <= limit:
            return label
    return "500+"
