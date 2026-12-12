"""Parser and categoriser tests on synthetic statement text (no real data)."""
from paisapulse.categorize import categorize, rule_category
from paisapulse.demo import demo_transactions
from paisapulse.parsers import detect_source, parse_gpay_text, parse_phonepe_text, parse_text, to_dataframe

PHONEPE = """Transaction Statement for 98XXXXXX10
Nov 01, 2026 - Nov 30, 2026
Date Transaction Details Type Amount
Nov 30, 2026 Paid to SWIGGY DEBIT ₹245
10:15 am Transaction ID T2611301015
UTR No. 432100001
Paid by XXXXXXXX1234
Nov 29, 2026 Received from Rahul Sharma CREDIT ₹1,500.50
08:02 pm Transaction ID T2611292002
Nov 29, 2026 Paid to Rapido DEBIT ₹62
07:40 pm Transaction ID T2611291940
Nov 28, 2026 Paid to Rapido DEBIT ₹62
07:40 pm Transaction ID T2611281940
Page 1 of 1
"""

# Layout of a real Google Pay statement as pdfplumber reads it (names and IDs made up).
GPAY_REAL = """Transaction statement
Transaction statement period Sent Received
01 September 2026 - 30 November 2026 ₹1,036.25 ₹500
Date & time Transaction details Amount
01 Sep, 2026 Received from Test Friend ₹500
03:46 PM UPI Transaction ID: 111111111111
Paid to HDFC Bank 0000
06 Sep, 2026 Paid to SWIGGY INSTAMART PRIVATE LIMITED ₹159
03:38 PM UPI Transaction ID: 222222222222
Paid by HDFC Bank 0000
07 Sep, 2026 Paid to Bundl Technologies pvt Ltd ₹840.25
06:05 PM UPI Transaction ID: 333333333333
Paid by HDFC Bank 0000
Page 1 of 2
Date & time Transaction details Amount
08 Sep, 2026 Paid to Ramesh Yadav ₹37
01:07 PM UPI Transaction ID: 444444444444
Paid by HDFC Bank 0000
"""

GPAY = """Transaction statement
Date & time Transaction details Amount
01 Nov, 2026 Paid to Blinkit ₹318
10:15 AM UPI Transaction ID: 123456789
Paid by State Bank of India 1234
02 Nov, 2026 Received from Priya Nair ₹2,000
09:00 PM UPI Transaction ID: 223456789
03 Nov, 2026 Paid to Spotify India ₹119
"""


def test_phonepe():
    rows = parse_phonepe_text(PHONEPE)
    assert len(rows) == 4
    assert rows[0]["payee"] == "SWIGGY" and rows[0]["amount"] == 245 and rows[0]["direction"] == "debit"
    assert rows[0]["time"] == "10:15 am"
    assert rows[1]["direction"] == "credit" and rows[1]["amount"] == 1500.50
    assert detect_source(PHONEPE) == "PhonePe"


def test_gpay():
    rows = parse_gpay_text(GPAY)
    assert [r["payee"] for r in rows] == ["Blinkit", "Priya Nair", "Spotify India"]
    assert rows[1]["direction"] == "credit"
    assert rows[2]["time"] == ""
    _, src = parse_text(GPAY)
    assert src == "Google Pay"


def test_gpay_real_layout():
    rows, src = parse_text(GPAY_REAL)
    assert src == "Google Pay" and len(rows) == 4
    assert sum(r["amount"] for r in rows if r["direction"] == "debit") == 1036.25  # matches the header's Sent
    assert rows[0]["direction"] == "credit" and rows[3]["time"] == "01:07 PM"
    cats = list(categorize(to_dataframe(rows)).category)
    assert cats == ["Money in", "Quick commerce", "Food delivery", "Small payments to people"]


def test_dedupe_hashes():
    df = to_dataframe(parse_phonepe_text(PHONEPE))
    assert df.txn_hash.is_unique  # two Rapido rides on different days stay separate
    df2 = to_dataframe(parse_phonepe_text(PHONEPE + PHONEPE))
    assert df2.txn_hash.nunique() == len(df2)  # repeated identical rows within one file still count
    both = to_dataframe(parse_phonepe_text(PHONEPE))
    assert set(both.txn_hash) == set(df.txn_hash)  # same statement uploaded twice -> same hashes


def test_rules():
    assert rule_category("SWIGGY") == "Food delivery"
    assert rule_category("Blinkit") == "Quick commerce"
    assert rule_category("Uber India") == "Cabs & travel"
    assert rule_category("Coca Cola Store") != "Cabs & travel"  # 'ola' must not match inside 'Cola'
    assert rule_category("Spotify India") == "Subscriptions"
    assert rule_category("Rahul Sharma") == "Transfers to people"
    assert rule_category("Rahul Sharma", amount=40) == "Small payments to people"
    assert rule_category("MC DONALDS") == "Food & dining"
    assert rule_category("SWIGGY INSTAMART") == "Quick commerce"
    assert rule_category("ROPPEN TRANSPORTATION SERVICES PRIVATE LIMITED") == "Cabs & travel"
    assert rule_category("Shree Ganesh General Stores") == "Other"


def test_overrides_remembered_per_merchant():
    df = to_dataframe(parse_phonepe_text(PHONEPE))
    out = categorize(df, {"rapido": "Other"})
    assert set(out.loc[out.payee == "Rapido", "category"]) == {"Other"}
    assert set(out.loc[out.payee == "Rapido", "category_source"]) == {"user"}


def test_demo():
    d = categorize(demo_transactions())
    assert len(d) > 100 and d.txn_hash.is_unique
    assert "Food delivery" in set(d.category)


def test_bucket():
    from paisapulse.analytics import bucket
    assert [bucket(n) for n in (0, 5, 225, 600)] == ["0", "1-25", "101-250", "500+"]
