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

## Stack (planned)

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
