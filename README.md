# PaisaPulse

**Upload your UPI statement and see where your money actually went this month.**

**Live app:** https://paisapulse-gray.vercel.app 

<p>
  <img src="docs/screenshots/landing-375.png" alt="Landing page on a phone" width="220">
  <img src="docs/screenshots/dashboard-375.png" alt="Dashboard with budget alerts on a phone" width="220">
  <img src="docs/screenshots/fix-sheet-375.png" alt="Fixing a category" width="220">
</p>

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

## What the app does

- **Upload** Google Pay or PhonePe statement PDFs (or a CSV), password-protected ones too; read in memory, never stored. Overlapping statements are merged without double counting
- **Check your totals** against the statement header before trusting anything
- **Dashboard**: total spent, payments, average per day, categories, small payments to people, top merchants, weekly trend, money in kept separate
- **Rule-based categories**: food delivery, quick commerce, food & dining, cabs & travel, shopping, entertainment, subscriptions, bills & recharges, transfers to people, small payments to people, other
- **Fix a category** once and every payment to that name follows
- **Budgets** with four states (on track, getting close, over, on pace to go over), shown with a bar, an icon and a label
- **Guest mode by default**: nothing stored, no cookies. Optional **Google sign-in** keeps statements, fixes and budgets; **delete my account and all data** in one step
- Built mobile-first; every animation respects reduced-motion settings

## Event tracking

Anonymous events go to PostHog. It runs in browser memory only (no cookies or local storage), with one random ID per tab, no person profiles, autocapture or session recording. Events never include amounts, merchant names or dates; transaction counts are bucketed (for example 101-250).

| Event | When | Properties |
| --- | --- | --- |
| app_opened | First load in a tab | signed_in |
| demo_loaded | Sample data loaded | |
| statement_uploaded | "Read my statement" clicked | files, has_csv |
| parse_completed | Each file finishes parsing | status, source_app, txn_count (bucket), duration_ms |
| totals_confirmed | "These match my statement" clicked | |
| parse_reported_wrong | "Something looks wrong" clicked | source_app |
| insight_viewed | Dashboard shown for a new dataset | mode (demo, guest or signed-in), months |
| month_changed | Month switcher used | view |
| category_fixed | A category changed | from_category, to_category |
| budget_set / budget_removed | Budget saved or removed | category |
| budget_alert_shown | A getting-close, over-budget or on-pace alert appears | level, category |
| signed_in | Google sign-in completes | is_new_user |
| data_cleared | "Clear everything now" clicked | |
| account_deleted | Signed-in user deletes their account | |

Funnel: app_opened → statement_uploaded → parse_completed (success) → totals_confirmed → insight_viewed → category_fixed or budget_set.

## Metrics plan

- **North Star:** Weekly Engaged Spenders, users who view their insights and take at least one action (fix a category, set a budget) in a week
- **Funnel:** landing → upload → parse success → totals confirmed → insight viewed → action taken
- **Guardrails:** parse failure rate, category fix rate (a proxy for categorisation errors), time to process an upload
- **First experiment:** weekly summary with loss framing ("₹640 more on food delivery than last week") vs a neutral summary, measured on 7-day return rate

## Run it locally

~~~bash
pip install -r requirements-dev.txt
uvicorn api.main:app --reload --port 8000          # API on :8000 (guest mode needs no database)
cd web && npm install && npm run dev               # web on :3000
~~~

Tests: `python -m pytest -q` (the account tests need a local Postgres, see `CLAUDE.md`) and
`cd web && npm run e2e` (Playwright). CI runs all of them on every push.

Configuration lives in environment variables; `.env.example` lists every one with empty values.

## Hosting

| Part | Where |
| --- | --- |
| Web app | Vercel, root directory `web/`, deploys from `main` |
| API | Render, from `render.yaml`, deploys from `main` |
| Database | Neon Postgres (signed-in users only) |
| Analytics | PostHog |
| Checks | GitHub Actions on every push (`.github/workflows/ci.yml`) |

## Project structure

~~~
web/                       Next.js app: screens, guest memory, Google sign-in, analytics
web/src/styles/tokens.css  Design tokens (colour, type, spacing, motion)
web/e2e/                   Playwright end-to-end tests
api/                       FastAPI app: /parse, /categorize, /demo and signed-in /me endpoints
api/schema.sql             Postgres tables for signed-in users (no email or name stored)
paisapulse/parsers.py      Google Pay / PhonePe / CSV parsers, duplicate-safe transaction hashes
paisapulse/categorize.py   Category rules and per-merchant user overrides
paisapulse/demo.py         Made-up transactions for demo mode
tests/                     API, parser and account tests on synthetic statements (no real data)
docs/PRD.md                Product requirements
docs/discovery-memo.md     The research behind the product
render.yaml                Render setup for the API
~~~

## Roadmap

- Weekly summary email, then the A/B test above
- SQL funnel and cohort analysis on the event data once real users arrive
- More statement formats (Paytm and BHIM were next most used)

The first Streamlit prototype is kept on the [`streamlit-prototype`](https://github.com/navyamathur89/paisapulse/tree/streamlit-prototype) branch.

Built by Navya Mathur. Not financial advice.
