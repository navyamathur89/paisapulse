"""PaisaPulse: see where your UPI money went.

Run locally:  streamlit run app.py
"""
from __future__ import annotations

import calendar
import time

import pandas as pd
import plotly.express as px
import streamlit as st

from paisapulse.analytics import bucket, track, track_once
from paisapulse.categorize import CATEGORIES, categorize
from paisapulse.demo import demo_transactions
from paisapulse.parsers import parse_csv, parse_text, pdf_to_text, to_dataframe

SERIES = "#257de0"  # one series per chart, so one colour
BUDGET_WARN = 0.8   # warn at 80% of a budget

st.set_page_config(page_title="PaisaPulse: where did my UPI money go?", page_icon="₹", layout="wide")

ss = st.session_state
ss.setdefault("txns", pd.DataFrame())
ss.setdefault("overrides", {})
ss.setdefault("budgets", {})
ss.setdefault("mode", None)
ss.setdefault("load_id", 0)

track_once("app_opened")


def rupees(x: float) -> str:
    return f"₹{x:,.0f}"


def load(df: pd.DataFrame, mode: str):
    ss.txns = df.drop_duplicates("txn_hash").sort_values("date").reset_index(drop=True)
    ss.mode = mode
    ss.load_id += 1


# ---------- Sidebar: get data in ----------
with st.sidebar:
    st.header("Add your statement")
    st.info(
        "**Privacy:** your file is read in memory and never saved. "
        "Nothing is stored after you close this tab. No bank login, no SMS access. "
        "We count anonymous usage (like \"statement uploaded\"), never your transactions or amounts.",
        icon="🔒",
    )
    files = st.file_uploader(
        "UPI statement PDF (Google Pay or PhonePe)", type=["pdf"], accept_multiple_files=True,
        help="In Google Pay: profile photo, then Settings, then Statement. Download the last 1 to 3 months.",
    )
    password = st.text_input("PDF password (only if the file asks for one)", type="password")
    csv_file = st.file_uploader("Other app? Upload a CSV with date, description, amount", type=["csv"])

    if st.button("Read my statement", type="primary", disabled=not (files or csv_file), width="stretch"):
        track("statement_uploaded", files=len(files or []), csv=bool(csv_file))
        frames, problems = [], []
        for f in files or []:
            t0 = time.perf_counter()
            try:
                rows, source = parse_text(pdf_to_text(f.getvalue(), password))
                status = "success" if rows else "no_transactions"
                if rows:
                    frames.append(to_dataframe(rows))
                else:
                    problems.append(f"{f.name}: no transactions found. Is it a Google Pay or PhonePe statement?")
            except Exception as e:  # wrong password, scanned PDF, etc.
                rows, source, status = [], "unknown", f"error_{type(e).__name__}"
                problems.append(f"{f.name}: couldn't read it ({type(e).__name__}). If it's password protected, enter the password.")
            track("parse_completed", status=status, source_app=source, txn_count=bucket(len(rows)),
                  duration_ms=round((time.perf_counter() - t0) * 1000))
        if csv_file:
            try:
                frames.append(parse_csv(csv_file.getvalue()))
                track("parse_completed", status="success", source_app="CSV")
            except Exception as e:
                problems.append(f"{csv_file.name}: {e}")
                track("parse_completed", status="error_csv", source_app="CSV")
        for p in problems:
            st.error(p)
        if frames:
            load(pd.concat(frames, ignore_index=True), "upload")

    st.divider()
    st.caption("No statement handy?")
    if st.button("Try it with sample data", width="stretch"):
        load(demo_transactions(), "demo")
        track("demo_loaded")

    if ss.mode:
        st.divider()
        with st.expander("Monthly budgets", expanded=not ss.budgets):
            st.caption("Set a limit for any category. You'll see a warning at 80% and when you go over.")
            b_cat = st.selectbox("Category", CATEGORIES, key="budget_cat")
            b_amt = st.number_input("Monthly limit (₹)", min_value=0, step=500, value=int(ss.budgets.get(b_cat, 0)),
                                    key=f"budget_amt_{b_cat}")
            if st.button("Save budget", width="stretch"):
                if b_amt > 0:
                    ss.budgets[b_cat] = b_amt
                    track("budget_set", category=b_cat)
                else:
                    ss.budgets.pop(b_cat, None)
                    track("budget_removed", category=b_cat)
                st.rerun()
            for c, a in ss.budgets.items():
                st.caption(f"{c}: {rupees(a)} a month")

        if st.button("Clear everything", width="stretch"):
            ss.txns, ss.overrides, ss.budgets, ss.mode = pd.DataFrame(), {}, {}, None
            track("data_cleared")
            st.rerun()


# ---------- Main ----------
st.title("PaisaPulse")
st.caption("Upload your UPI statement and see where your money actually went this month.")

if ss.txns.empty:
    c1, c2, c3 = st.columns(3)
    c1.markdown("**1. Download your statement**  \nGoogle Pay or PhonePe, last month.")
    c2.markdown("**2. Upload it on the left**  \nRead in memory, never stored.")
    c3.markdown("**3. See where it went**  \nCategories, budgets, top merchants, weekly trend.")
    st.markdown("Or click **Try it with sample data** in the sidebar to explore with made-up transactions.")
    st.stop()

df = categorize(ss.txns, ss.overrides)

if ss.mode == "demo":
    st.warning("You're looking at **sample data** (made-up transactions). Upload your own statement to see yours.", icon="🧪")

# Parse check: lets the user compare totals with their statement.
out_all = df.loc[df.direction == "debit", "amount"].sum()
in_all = df.loc[df.direction == "credit", "amount"].sum()
src = ", ".join(sorted(df.source_app.unique()))
st.caption(
    f"Read **{len(df)} transactions** from {src}, {df.date.min():%d %b %Y} to {df.date.max():%d %b %Y}. "
    f"Money out {rupees(out_all)}, money in {rupees(in_all)}. Check these totals match your statement."
)

# Month filter
months = sorted(df.date.dt.to_period("M").unique(), reverse=True)
labels = ["All"] + [m.strftime("%B %Y") for m in months]
pick = st.selectbox("Month", labels, index=1)  # latest month by default
if ss.get("last_pick") not in (None, pick):
    track("month_changed", view="all" if pick == "All" else "single_month")
ss.last_pick = pick
period = None if pick == "All" else months[labels.index(pick) - 1]
view = df if period is None else df[df.date.dt.to_period("M") == period]
spend = view[view.direction == "debit"]

if spend.empty:
    st.info("No spending in this period.")
    st.stop()

track_once("insight_viewed", key=f"insight-{ss.load_id}", mode=ss.mode, months=len(months))

# Headline numbers
n_days = max(1, (view.date.max() - view.date.min()).days + 1)
by_cat = spend.groupby("category")["amount"].sum().sort_values(ascending=False)
m1, m2, m3, m4 = st.columns(4)
m1.metric("Total spent", rupees(spend.amount.sum()))
m2.metric("Payments", f"{len(spend)}")
m3.metric("Average per day", rupees(spend.amount.sum() / n_days))
m4.metric(f"Biggest category ({by_cat.iloc[0] / by_cat.sum():.0%} of spend)", by_cat.index[0])

# Budgets
if ss.budgets:
    st.subheader("Budgets")
    if period is None:
        st.caption("Pick a single month above to check your budgets.")
    else:
        days_in_month = calendar.monthrange(period.year, period.month)[1]
        last_day = int(view.date.max().day)
        partial = last_day < days_in_month  # statement ends before the month does
        for cat, limit in sorted(ss.budgets.items(), key=lambda kv: -by_cat.get(kv[0], 0) / kv[1]):
            spent = float(by_cat.get(cat, 0))
            share = spent / limit
            pace = spent / last_day * days_in_month if partial and last_day else spent
            if share >= 1:
                st.error(f"**{cat}: over budget.** {rupees(spent)} of {rupees(limit)} ({share:.0%}).", icon="🚨")
                level = "over"
            elif share >= BUDGET_WARN:
                st.warning(f"**{cat}: {share:.0%} of budget used.** {rupees(spent)} of {rupees(limit)}.", icon="⚠️")
                level = "warning"
            elif partial and pace > limit:
                st.warning(f"**{cat}: on pace to go over.** {rupees(spent)} so far; at this rate about "
                           f"{rupees(pace)} by month end, against {rupees(limit)}.", icon="📈")
                level = "pace"
            else:
                st.success(f"**{cat}:** {rupees(spent)} of {rupees(limit)} ({share:.0%}).", icon="✅")
                level = "ok"
            st.progress(min(share, 1.0))
            if level != "ok":
                track_once("budget_alert_shown", key=f"alert-{ss.load_id}-{period}-{cat}", level=level, category=cat)
elif ss.mode:
    st.caption("Tip: set a monthly budget for a category in the sidebar to get alerts.")

left, right = st.columns([3, 2])

with left:
    st.subheader("Where it went")
    cat_df = by_cat.reset_index()
    cat_df["share"] = cat_df.amount / cat_df.amount.sum()
    cat_df["label"] = [f"{rupees(a)}  ({s:.0%})" for a, s in zip(cat_df.amount, cat_df.share)]
    fig = px.bar(cat_df, x="amount", y="category", orientation="h", text="label",
                 custom_data=["share"])
    fig.update_traces(marker_color=SERIES, marker_line_width=0, textposition="outside", cliponaxis=False,
                      hovertemplate="%{y}<br>%{x:,.0f} rupees (%{customdata[0]:.0%})<extra></extra>")
    fig.update_layout(yaxis=dict(autorange="reversed", title=None), xaxis=dict(visible=False),
                      height=60 + 38 * len(cat_df), margin=dict(l=0, r=80, t=10, b=10), bargap=0.35)
    st.plotly_chart(fig, width="stretch", config={"displayModeBar": False})

with right:
    st.subheader("Top merchants")
    top = (spend.groupby("payee").agg(spent=("amount", "sum"), payments=("amount", "size"))
           .sort_values("spent", ascending=False).head(10).reset_index())
    top["spent"] = top.spent.map(rupees)
    st.dataframe(top.rename(columns={"payee": "Merchant", "spent": "Spent", "payments": "Payments"}),
                 hide_index=True, width="stretch")

st.subheader("Spending by week")
weekly = (spend.set_index("date").resample("W-SUN")["amount"].sum().reset_index())
weekly["week"] = (weekly.date - pd.Timedelta(days=6)).dt.strftime("Week of %d %b")
fig2 = px.bar(weekly, x="week", y="amount")
fig2.update_traces(marker_color=SERIES, marker_line_width=0,
                   hovertemplate="%{x}<br>%{y:,.0f} rupees<extra></extra>")
fig2.update_layout(xaxis_title=None, yaxis_title="₹ spent", height=300, margin=dict(l=0, r=0, t=10, b=10),
                   bargap=0.35, yaxis=dict(gridcolor="rgba(128,128,128,0.15)"))
st.plotly_chart(fig2, width="stretch", config={"displayModeBar": False})
st.caption("Weeks run Monday to Sunday, so the first and last weeks of a month can be partial.")

# Fix categories
st.subheader("Fix a category")
st.caption("Change a category and it's remembered for every payment to that merchant.")
edit_src = spend.sort_values("date", ascending=False)[["date", "payee", "amount", "category", "merchant"]].reset_index(drop=True)
edited = st.data_editor(
    edit_src,
    column_config={
        "date": st.column_config.DateColumn("Date", format="DD MMM YYYY", disabled=True),
        "payee": st.column_config.TextColumn("Paid to", disabled=True),
        "amount": st.column_config.NumberColumn("Amount (₹)", format="%.0f", disabled=True),
        "category": st.column_config.SelectboxColumn("Category", options=CATEGORIES, required=True),
        "merchant": None,
    },
    hide_index=True, width="stretch", height=360, key="editor",
)
changed = edited[edited.category != edit_src.category]
if not changed.empty:
    for i, r in changed.iterrows():
        ss.overrides[r.merchant] = r.category
        track("category_fixed", from_category=edit_src.loc[i, "category"], to_category=r.category)
    del ss["editor"]  # clear the table's pending edits so they don't land on the wrong rows after rerun
    st.rerun()

if ss.overrides:
    st.caption(f"Your fixes: {len(ss.overrides)} merchant(s) re-categorised.")

st.divider()
st.caption("PaisaPulse v0.2 · built by Navya Mathur · [source on GitHub](https://github.com/navyamathur89/paisapulse) · "
           "Not financial advice. Your data never leaves this session.")
