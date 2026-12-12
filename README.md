# PaisaPulse

Upload your UPI statement and see, in under a minute, where your money actually went this month, plus one weekly nudge that helps you spend less on what you regret.

**Status:** Discovery (December 2026). 38 survey responses and 3 user interviews so far. v0 target: live demo by Dec 26, 2026.

## Problem

Students and young earners in India make many small UPI payments across several apps and bank accounts. They have no single view of where the money went, and they only find out they overspent at month end.

- In an IIIT Delhi survey of 276 adults, 74.2% said using UPI made them spend more ([arXiv 2401.09937](https://arxiv.org/abs/2401.09937)). Self-reported and a small sample, so treated as a lead to test, not proof.
- UPI handled 24.72 billion transactions worth ₹31.13 lakh crore in November 2026 (NPCI).

## Hypotheses being tested

| # | Hypothesis |
| --- | --- |
| H1 | Most students pay through 2 or more UPI apps or bank accounts |
| H2 | Students regret a specific category (food delivery, quick commerce, cabs) |
| H3 | People will upload a statement PDF if the file is deleted right after parsing |
| H4 | Few people track spending today, and those who do quit within weeks |
| H5 | A weekly nudge would bring people back |

## Metrics

- **North Star:** Weekly Engaged Spenders (users who view their insights and take at least one action in a week)
- **Funnel:** landing_viewed → signup_completed → statement_uploaded → parse_completed → insight_viewed → action taken
- **Guardrails:** parse failure rate, category fix rate, account deletions, p95 upload time

## Stack (planned)# PaisaPulse

**Upload your UPI statement and see where your money actually went this month.**

**Live app:** https://paisapulse.streamlit.app (click *Try it with sample data* to explore without uploading anything)

## The problem

Students make dozens of small UPI payments a week, mostly funded by their parents, and only notice they overspent at month end. UPI apps show a list of payments to names, not a picture of where the money went.

I tested this before building anything:

- **51 survey responses** (92% students, 90% mainly funded by parents)
- **6 user interviews** with students at KJSCE, Mumbai

## What I found

| Finding | Number |
| --- | --- |
| Surprised by month-end spending at least sometimes | **90%** (46 of 51) |
| Surprised most months or every month | 43% (22 of 51) |
| ...even though they rate their confidence in their spending number | 4.2 out of 5 on average |
| Use Google Pay as their main app | 69% (35 of 51) |
| Would upload a statement if the file is deleted after processing | 45% (12% yes, 33% maybe) |
| Most wanted features | category breakdown (55%), budget alerts (49%) |

From the interviews:

1. **Payment history shows names, not what the money was for** (3 of the 4 interviews written up in detail). One student said the names are vague, show people instead of what she spent on, and later she can't remember. On a real 3-month statement I tested, 59% of spending went to people's names; 46 of those payments were ₹150 or less, which are mostly autos, chai and street food.
2. **People notice overspending but don't act on it.** Food delivery, movie tickets and online clothes came up, and none of those three people changed anything afterwards.
3. **Trust is the main barrier to uploading.** Only 1 of the 4 detailed interviews gave a plain yes; others wanted proof the file is safe (encryption, verification).
4. **Effort kills tracking.** One student built his own tracker and quit because uploading a file each time was too much work, which is a direct risk for this product.

What changed because of this:

- **Google Pay parser first**, since 69% use it most.
- **"Small payments to people"** as its own category, so ₹30 auto rides don't hide inside "transfers to friends".
- **Demo mode and in-memory processing**, so people can try it before trusting it with a file.
- Multi-app consolidation dropped down the list: only 39% use 2+ apps and 18% have 2+ linked accounts.

Full write-up: [docs/discovery-memo.md](docs/discovery-memo.md)

## What v0 does

- Reads Google Pay and PhonePe statement PDFs, plus a CSV fallback for other apps
- Checks itself: shows money out and money in so you can compare with the statement header (on a real 225-transaction Google Pay statement, both totals matched to the paisa)
- Rule-based categories: food delivery, quick commerce, food & dining, cabs & travel, shopping, entertainment, subscriptions, bills, transfers and small payments to people
- Dashboard: total spent, payments, average per day, category split, top merchants, weekly trend, month picker
- **Fix a category** once and it's remembered for every payment to that merchant
- Duplicate-safe: uploading overlapping statements doesn't double count (hash per transaction)
- **Privacy:** the file is read in memory and never saved; nothing is stored after you close the tab

## Metrics plan (v1)

- **North Star:** Weekly Engaged Spenders, users who view their insights and take at least one action (fix a category, set a budget) in a week
- **Funnel:** landing → upload → parse success → insight viewed → action taken
- **Guardrails:** parse failure rate, category fix rate (a proxy for categorisation errors), time to process an upload
- **First experiment:** weekly summary with loss framing ("₹640 more on food delivery than last week") vs a neutral summary, measured on 7-day return rate

## Run it locally

~~~bash
pip install -r requirements.txt
streamlit run app.py
pytest -q
~~~

## Project structure

~~~
app.py                     Streamlit app (upload, dashboard, category fixes, demo mode)
paisapulse/parsers.py      Google Pay / PhonePe / CSV parsers, duplicate-safe transaction hashes
paisapulse/categorize.py   Category rules and per-merchant user overrides
paisapulse/demo.py         Made-up transactions for demo mode
tests/test_parsers.py      Tests on synthetic statements (no real data in this repo)
~~~

## Roadmap

- Budget alerts per category (49% asked for this)
- Weekly summary email, then the A/B test above
- Event tracking (PostHog) and SQL funnel and cohort analysis
- More statement formats (Paytm and BHIM were next most used)

Built by Navya Mathur. Not financial advice.


React / Next.js (Vercel) · Node / Express (Render) · Postgres (Neon or Supabase) · PostHog for product analytics and A/B tests · GitHub Actions for CI. v1 adds a Redis job queue and a background parser worker.

## Privacy

- Raw statement PDFs are deleted right after parsing. Only parsed transactions are stored.
- One-click delete of the account and all data.
- No personal data in URLs or analytics events; amounts are bucketed.
- **Real statements are never committed to this repo.** Test fixtures are redacted or synthetic.

## Roadmap

1. Dec 10 to 19: user interviews, survey analysis, PRD, parser for one statement format
2. Dec 20 to 26: v0 live (login, upload, parse preview, dashboard, re-categorise, demo mode, event tracking)
3. Jan 2027: v1 (job queue, second statement format, weekly digest, Wrapped card, budgets) and campus launch
4. Jan to Feb 2027: funnel and cohort analysis in SQL, A/B test on the weekly digest
5. Feb 2027: experiment readout and decision memo

## Docs

- `docs/` will hold the PRD, interview synthesis, survey analysis, metric tree and experiment readouts.
