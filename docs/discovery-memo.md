# PaisaPulse discovery memo

**Navya Mathur · December 2026 · Draft v1**

> Dated record of the discovery behind PaisaPulse. "v0" below is the first Streamlit prototype (kept on the `streamlit-prototype` branch); the research led to the current web app, live at https://paisapulse-gray.vercel.app.

## Decision

Build v0 as a Google Pay statement reader that shows where money went by category, with "small payments to people" split out, a demo mode, and no stored data. Next, add budget alerts. Drop multi-app consolidation from the near-term plan.

## What I set out to learn

Do students lose track of their UPI spending, and would they use a tool that reads their statement to show where the money went?

| # | Hypothesis | Result |
| --- | --- | --- |
| H1 | Most students pay through 2+ UPI apps or bank accounts | **Not supported.** 39% use 2+ apps; 18% have 2+ linked accounts |
| H2 | One spending category drives most regret | **Not supported as one category.** Cabs and autos lead at 25%; food (canteen, quick commerce, delivery) together is 51% |
| H3 | People will upload a statement if the file is deleted after processing | **Weak.** 45% open (12% yes, 33% maybe), 55% no |
| H4 | Few people track spending, and month-end surprises are common | **Supported on surprise:** 90% are surprised at least sometimes, 43% most months or every month. 51% rely on their UPI or bank app's own summary |
| H5 | A weekly nudge would bring people back | **Partly.** Weekly summary was the 3rd most wanted feature (35%), behind category breakdown (55%) and budget alerts (49%) |

## Method

- **Survey:** 51 responses to a 14-question Google Form, December 2026. 92% students, 90% mainly funded by parents.
- **Interviews:** 6 students, asking about past behaviour rather than the idea.
- **Statement test:** one real 3-month Google Pay statement (225 transactions) to check the parser and see what real data looks like.

## What I heard

1. **History shows names, not what the money was for.** This came up in 3 of the 4 interviews written up in detail. One student said the names are vague, show people rather than what she spent on, and she can't remember later. In the test statement, 59% of spending went to people's names, and 46 of those payments were ₹150 or less (autos, chai, street food).
2. **People notice overspending and do nothing.** Three people named a recent overspend (food delivery, movie tickets, online clothes). None changed anything afterwards.
3. **Confidence is high but so is surprise.** The average confidence in their own monthly spend was 4.2 out of 5, yet 90% are still surprised at month end.
4. **Trust decides uploads.** Of the 4 detailed interviews, only 1 said a plain yes to uploading a statement. One more would only because she knows me; the other two asked for encryption or some form of verification.
5. **Effort kills tracking.** One student built his own tracker and stopped because uploading a file each time was too much work.

## What I built and why

| Decision | Because |
| --- | --- |
| Google Pay parser first | 69% use it as their main app |
| "Small payments to people" category | Names hide autos and street food; interviewees said this was the confusing part |
| Demo mode with made-up data | 55% wouldn't upload, so people need to see value before trusting it |
| File read in memory, never stored | Trust was the main objection |
| Fix a category once, remembered per merchant | Rules can't know what a person's name was for |

v0 parses the test statement with both totals matching the statement header to the paisa (₹36,910.23 sent, ₹41,772.20 received), and puts all but 2.5% of spending into a named category.

## Risks

- **Upload friction.** The student who quit his own tracker is the warning. If people won't upload each month, the product fails however good the dashboard is.
- **Small sample.** With 51 responses, differences under about 15 percentage points are within noise.
- **Category guesses.** "Small payments to people" is a rule of thumb (₹150 or less), not certainty.

## What's next

1. **Budget alerts per category**, the second most wanted feature (49%).
2. **Instrument the funnel** (upload → parse success → insight viewed → category fixed) and track the North Star, Weekly Engaged Spenders.
3. **Test reducing upload effort:** a monthly reminder with a one-tap link to the statement download, measured on second-month upload rate.
4. **Experiment:** weekly summary with loss framing vs neutral, on 7-day return rate.
5. **Paytm and BHIM parsers**, the next most used apps (12 and 9 users).
