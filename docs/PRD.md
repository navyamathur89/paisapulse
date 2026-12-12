# PaisaPulse PRD for Claude Code

Dec 12, 2026 · Navya

> Markdown copy of the PRD PDF. If this and the PDF ever disagree, the PDF wins; tell Navya.

## Brand foundation

Before a brand can look different, it needs to know what makes it different. These five questions set the positioning, messaging and identity that every screen, line of copy and design choice in PaisaPulse must follow. The answers come from 51 survey responses, 6 student interviews and a real 3-month Google Pay statement.

### 1. Why does this product exist?

*Uncovers: purpose, vision and core motivation. Not what we sell, but why the product exists in the first place.*

**Answer:** UPI made paying effortless, and in doing so made spending invisible. A ₹40 auto ride, a ₹180 Swiggy order and a ₹120 chai run never feel like spending, until the month runs out early. PaisaPulse exists so that young people can see where their money goes without effort and without judgment, and build their first real money habit while the amounts are still small.

**Vision:** the first money habit for India's UPI generation.

### 2. Who are we trying to reach?

*Uncovers: the ideal customer, their behaviours, needs and expectations, and what they care about.*

**Answer:** college students aged 18 to 22 in Indian cities, starting in Mumbai.

- **Funded by parents:** 90% of survey respondents are mainly funded by their parents, and some parents check spending weekly or monthly.
- **Phone-first and Google Pay-first:** 69% use Google Pay as their main app. They pay many small amounts, many times a week.
- **Confident but surprised:** they rate their confidence in their own monthly spending at 4.2 out of 5, yet 90% are surprised by month-end spending at least sometimes.
- **Won't track by hand:** 51% rely on the summary inside their UPI or bank app. One interviewee built his own tracker and quit because uploading a file each time was too much effort.
- **Privacy-conscious:** only 45% would upload a statement even if it's deleted afterwards.
- **What they care about:** not running out of money before month end, not having awkward conversations with parents, knowing where they can cut back, and keeping their data private.

### 3. What problem are we solving?

*Uncovers: the challenge, frustration or desire the brand addresses. This defines the value proposition, messaging and positioning.*

**Frustration:** UPI history is a list of names and amounts, not a picture of where the money went. Three of the four interviewees written up in detail said this unprompted: payments show people's names, not what they were for, and later they can't remember. In the test statement, 59% of spending went to people's names, and 46 of those payments were ₹150 or less, which are mostly autos, chai and street food.

**Challenge:** people notice overspending but do nothing about it. Three interviewees named a recent overspend (food delivery, movie tickets, online clothes) and changed nothing afterwards.

**Desire:** "Let me know where I can cut back." The most wanted features were a category breakdown (55%) and budget alerts (49%).

**Value proposition:** upload the statement you already have and, in under a minute, see where your money went this month, which payments to cut, and whether you're on track. No bank login, no SMS access, no spreadsheets.

### 4. Why should someone choose us?

*Uncovers: competitive advantage, unique strengths and brand differentiation.*

| Alternative | What it lacks | What PaisaPulse does instead |
| --- | --- | --- |
| Spend summary inside UPI and bank apps | Shows payee names, not what the money was for | Categorises every payment, including small payments to people |
| Expense tracker apps | Often need SMS permissions, bank linking or manual entry | Works from the statement file you already have; no SMS, no bank login |
| Spreadsheets or notes | Too much effort; people stop | One upload, one fix per merchant, remembered forever |
| Doing nothing | Month-end surprise every month | Budget alerts at 80%, over budget, and on pace to go over |

**Unique strengths:**

- **Trust by design:** guest mode stores nothing; files are read in memory and never saved.
- **Built for how students actually pay:** "small payments to people" is its own category, because that's where student money disappears.
- **Learns from one fix:** correct a category once and every payment to that merchant follows.
- **Checks itself:** shows money in and money out so users can match them against the statement header before trusting the numbers.
- **No guilt:** insights come with a next step, never a lecture.

### 5. How do we want to be remembered?

*Uncovers: brand personality, tone of voice and visual direction.*

**The one thing:** "PaisaPulse showed me where my paisa went, and didn't judge me for it." **Clarity without guilt.**

**Brand personality:**

- **Honest:** shows the real number, checks its own totals, admits what's a guess.
- **Warm:** a friend who's good with money, not a bank, not a parent.
- **Light:** a little wit, a touch of Hinglish in headlines ("Paisa gaya kahan?"), never silly about money.
- **Calm:** no alarms, no flashing red, no exclamation marks in warnings.

**Tone of voice:**

- Say what happened, then what to do next: "Food delivery is ₹1,619 over your ₹3,000 budget. Want to see which orders?"
- Short sentences, plain English, everyday words. Hinglish only in headlines and small moments of delight.
- Never "You overspent!", "Oops!", guilt, or finance jargon.

**What the visuals must convey** (the actual fonts, motion and transitions come from Navya's reference images in the Design direction section): trustworthy and private, friendly and young, clear at a glance on a phone, calm rather than alarming.

## Product overview

PaisaPulse is a web app that reads a UPI statement PDF and shows, in under a minute, where the money went, which payments to cut and whether the user is on track for the month. This build turns the working Streamlit prototype (paisapulse.streamlit.app) into a production web app with sign-in, saved history and the full brand experience.

**What already exists in the repo** (github.com/navyamathur89/paisapulse):

- `paisapulse/parsers.py`: Google Pay and PhonePe statement parsers plus a CSV fallback, with duplicate-safe transaction hashes. On a real 225-transaction Google Pay statement, money in and money out matched the statement header exactly (₹36,910.23 sent, ₹41,772.20 received).
- `paisapulse/categorize.py`: rule-based categories and per-merchant user overrides. On that statement, only 2.5% of spending is left in "Other".
- `paisapulse/analytics.py`: anonymous PostHog event tracking.
- `app.py`: the Streamlit prototype (keep it running; don't delete it).
- `tests/test_parsers.py`: 8 passing tests on synthetic statements.
- `docs/discovery-memo.md`: the research behind every decision.

**Evidence behind the problem**

| Finding | Number |
| --- | --- |
| Surprised by month-end spending at least sometimes | 90% (46 of 51) |
| Surprised most months or every month | 43% |
| Average confidence in their own monthly spend | 4.2 out of 5 |
| Main app is Google Pay | 69% |
| Would upload a statement if it's deleted after processing | 45% (12% yes, 33% maybe) |
| Most wanted features | category breakdown 55%, budget alerts 49%, weekly summary 35% |
| Share of spending to people's names (test statement) | 59% |

**Biggest product risk:** effort and trust. If uploading feels risky or tedious, people won't come back next month. Every flow should be short, and privacy should be visible wherever data is handled.

## Users and jobs to be done

**Primary persona: the college student (build for this one).** 19, lives with family or in a hostel in Mumbai, gets money from parents each month, pays for autos, canteen food, Swiggy and Blinkit through Google Pay, and runs low around the 25th. Checks the Google Pay history now and then but can't tell where the money went from a list of names.

**Secondary persona: the first-job earner.** 22 to 25, own salary, rent and subscriptions. Same problem with bigger amounts. The product should work for them without changes.

**Jobs to be done**

1. When my month ends, I want to see where my money went, so I'm not surprised next month.
2. When I'm spending in a category I tend to regret, I want a heads-up before I go over, so I can slow down in time.
3. When I see a payment to a person's name, I want it sorted into what it was really for, so my picture is accurate.
4. When I try a new money app, I want to know my data is safe before I give it anything, so I don't regret sharing it.

## Features for this build

Each feature has a user story and acceptance criteria. A feature is done only when every criterion passes.

### F1. Upload and parse a statement

*As a student, I want to upload my Google Pay statement PDF and have it read automatically, so I don't type anything.*

- Accepts PDF (Google Pay, PhonePe) and CSV (date, description, amount, optional direction), up to 10 MB, with multiple files at once.
- Supports password-protected PDFs through an optional password field.
- Uses the existing `parse_text` and `pdf_to_text` functions unchanged.
- The same transaction uploaded twice (overlapping statements) is counted once, using `txn_hash`.
- Clear error messages for a wrong password, a scanned or image-only PDF, or an unsupported app, each with what to do next.
- Parsing a 225-transaction statement takes under 3 seconds.

### F2. Check your totals

*As a cautious user, I want to see that the app read my statement correctly before I trust it.*

- After parsing, show the number of transactions, the date range, money out and money in, and the source app.
- Two buttons: "These match my statement" (continues to the dashboard) and "Something looks wrong" (sends a `parse_reported_wrong` event and shows how to get help).

### F3. Dashboard

*As a student, I want to see where my money went this month at a glance.*

- Month switcher, defaulting to the latest month in the data; an "All months" view as well.
- Headline figures: total spent, number of payments, average per day, and biggest category with its share.
- Spending by category, sorted largest first, showing amount and share.
- A callout for small payments to people: count and total of payments of ₹150 or less to people's names, with a prompt to tag the regulars.
- Top 10 merchants by amount, with payment counts.
- Spending by week (Monday to Sunday), noting that the first and last weeks can be partial.
- Money in is shown separately and never counted as spending.

### F4. Fix a category

*As a user, I want to correct a wrong category once and have it stick.*

- Any spending payment's category can be changed from a list of the 11 categories in `categorize.py`.
- The fix applies to every payment to that merchant (matched by `normalize_merchant`), now and in future uploads.
- Signed-in users keep their fixes across sessions; guests keep them until they close the tab.
- The dashboard updates immediately after a fix.

### F5. Budgets and alerts

*As a student, I want to set a monthly limit for a category and get warned before I go over.*

- Set, change or remove a monthly limit for any category.
- Four states per budget: on track (under 80%), warning (80% to 99%), over (100% or more), and on pace to go over (statement ends before the month does and the projected month-end spend is above the limit).
- Each state has a progress bar, an icon and a text label, never colour alone.
- Budget copy follows the tone of voice in the brand foundation.
- Signed-in users keep budgets across sessions.

### F6. Accounts and guest mode

*As a privacy-conscious user, I want to try the app without an account, and sign in only if I want my history saved.*

- Guest mode is the default: nothing is written to the database, and everything disappears when the tab closes.
- Optional Google sign-in saves parsed transactions, category fixes and budgets.
- "Delete my account and all data" removes every row for that user immediately, after one confirmation.

### F7. Demo mode

*As a recruiter or a hesitant user, I want to try the app with made-up data before uploading anything.*

- A "Try with sample data" button on the landing page loads `demo_transactions()`.
- A clear banner says the data is made up, with a button to upload a real statement instead.

## Screens and user flows

This section says what each screen does and contains. How it looks comes from the Design direction section. Build mobile first (375 px wide), then adapt for desktop.

**Main flow:** Landing → Upload → Check your totals → Dashboard → (Fix categories, Budgets). The demo path skips Upload and Check your totals.

| Screen | Purpose | Must contain |
| --- | --- | --- |
| Landing | Explain the value in 5 seconds and earn trust | Headline "Paisa gaya kahan?", a one-line value proposition, a 3-step how-it-works (download, upload, see), a privacy promise (read in memory, never stored, no bank login, no SMS), primary "Upload statement" and secondary "Try with sample data" buttons |
| Upload | Get the file in with the least effort | Drag-and-drop area and file picker, Google Pay and PhonePe tabs each with a 3-step guide to downloading the statement, optional PDF password, CSV option for other apps, the privacy promise repeated next to the button |
| Check your totals | Prove the parse is right before showing insights | Transaction count, date range, money out, money in, source app, "These match my statement" and "Something looks wrong" |
| Dashboard | Answer "where did my money go this month?" | Month switcher, headline figures, budget alerts if any, spending by category, small-payments callout, top merchants, weekly trend, demo banner when in demo mode |
| Fix categories | Correct categories in as few taps as possible | Payments grouped by merchant, each with its current category; tapping opens the category list; a note that the fix applies to every payment to that merchant |
| Budgets | Set limits and see progress | One row per category with a limit field, a progress bar and its status; save and remove actions |
| Account | Control over data | Sign in or sign out, "Delete my account and all data" with one confirmation, a link to the privacy note |

**Empty, loading and error states:** every screen needs all three. Loading while parsing shows progress text ("Reading 225 transactions…"), never a blank screen. Errors say what happened and what to do next, in the brand's tone of voice.

## Design direction

Navya sets the visual design. The reference images attached alongside this PRD decide the fonts, animations and transitions. The brand foundation decides what those visuals must make people feel.

**Navya's design notes** *(add your design prompt here before giving this to Claude Code)*:

- [Describe the overall look you want]
- [Fonts you picked from the images, and where each is used]
- [Animations and transitions you picked, and where each is used]
- [Colours, if you have them]

**How Claude Code should use the reference images**

1. Before writing any UI code, list what you see in each image: fonts (name them if you can tell, or describe them), colours, spacing, corner shapes, animation and transition patterns. Show that list to Navya and wait for Navya's OK.
2. Turn the agreed list into design tokens (colours, type scale, spacing, radii, motion durations and easing) in one shared file, and use only those tokens in components.
3. Apply motion with purpose: page and screen transitions, numbers counting up on the dashboard, bars growing on first load, and sheets sliding in. Keep any single animation under 400 ms.
4. Where the images don't cover something, follow the brand foundation: trustworthy, friendly, clear on a phone, calm.

**Rules that apply whatever the images show**

- Respect `prefers-reduced-motion`: turn off non-essential animation when the user has asked for less motion.
- Text must meet WCAG AA contrast against its background.
- Status (on track, warning, over budget) is never shown by colour alone; always add an icon and a text label.
- Money uses tabular figures, the rupee sign and Indian digit grouping (₹1,23,456).
- Tap targets are at least 44 px.
- Fonts must support the rupee sign (₹). Check this before choosing one.

## Technical architecture

### Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, in `web/` | Fast to build, easy to deploy, good for animation libraries |
| Animation | Framer Motion (or whatever best matches the reference images) | Page transitions, count-ups and sheets |
| Charts | Recharts or Visx, styled with the design tokens | Simple bar charts that can animate |
| API | FastAPI (Python), in `api/` | Reuses `parsers.py` and `categorize.py` unchanged; no rewrite of tested code |
| Database | Postgres on Neon (free tier) | Signed-in users only |
| Auth | Google sign-in (NextAuth / Auth.js on the frontend, verified token on the API) | Most students already have a Google account |
| Analytics | PostHog (key from environment variables, never in code) | Already wired into the prototype |
| Hosting | Vercel for `web/`, Render for `api/` | Free tiers cover student-scale traffic |
| CI | GitHub Actions: pytest, a type check and a lint on every push | Catch breakages before deploy |

### API endpoints

| Method and path | What it does |
| --- | --- |
| POST /parse | Takes PDF or CSV file(s) and an optional password. Returns transactions plus a summary (count, date range, money in, money out, source). Never saves the file. |
| POST /categorize | Takes transactions and the user's overrides. Returns transactions with a category and category source. |
| GET /demo | Returns `demo_transactions()`. |
| GET, PUT /me/overrides | Signed-in only: read or update category fixes. |
| GET, PUT /me/budgets | Signed-in only: read or update budgets. |
| POST /me/statements | Signed-in only: save parsed transactions (deduplicated by txn_hash). |
| GET /me/transactions?month=YYYY-MM | Signed-in only: saved transactions for a month. |
| DELETE /me | Signed-in only: delete the user and every row that belongs to them. |

Guests use only /parse, /categorize and /demo; their data lives in browser memory.

### Data model (signed-in users only)

| Table | Columns |
| --- | --- |
| users | id, google_sub (unique), created_at |
| transactions | id, user_id, txn_hash, date, time, payee, merchant, direction, amount, narration, source_app, created_at; unique (user_id, txn_hash) |
| category_overrides | user_id, merchant, category; primary key (user_id, merchant) |
| budgets | user_id, category, monthly_limit; primary key (user_id, category) |

All user tables cascade-delete from users. Email addresses and names from Google aren't stored.

### Repo layout

- `web/`: the Next.js app
- `api/`: the FastAPI app, importing from `paisapulse/`
- `paisapulse/`: the existing Python package (parsers, categories, demo data, analytics), unchanged unless a test proves a bug
- `app.py`: the Streamlit prototype, kept as is
- `tests/`: existing tests plus new API tests
- `CLAUDE.md`: rules and plan for Claude Code

## Privacy and security rules

Trust is the product's main risk, so these rules are not optional. Claude Code must not break any of them, even temporarily.

1. **Never save uploaded files.** Read PDFs and CSVs in memory and discard them after parsing. No temp files, no object storage, no logging of file contents.
2. **Guests store nothing.** Guest data lives only in browser memory and is gone when the tab closes.
3. **Signed-in users store parsed transactions only.** No raw narration beyond what's already in the transaction row, no account numbers, no UPI IDs, no email or name from Google.
4. **One-click delete.** "Delete my account and all data" removes every row for that user at once.
5. **No personal data in analytics or logs.** No amounts, merchant names, payee names or dates in events or server logs. Counts are bucketed.
6. **No personal data in URLs.** Use request bodies, never query strings, for anything from a statement.
7. **Secrets stay out of git.** Keys live in environment variables (`.env.local`, Vercel and Render settings). Commit only an `.env.example` with empty values.
8. **Never commit real statements.** Tests use synthetic statements only. The `.gitignore` already blocks `.pdf`, `.csv` and `.xlsx` files.
9. **HTTPS only**, with CORS limited to the frontend's own domain.
10. **Explain it in plain words.** A short privacy note in the app says what is and isn't stored, in the brand's tone of voice, written for India's DPDP Act 2023 consent principles.

## Analytics events

The North Star is **Weekly Engaged Spenders**: people who view their insights and take at least one action (fix a category or set a budget) in a week. These events make it measurable. Use the same names as the prototype so the data joins up.

**Funnel:** app_opened → statement_uploaded → parse_completed (success) → totals_confirmed → insight_viewed → category_fixed or budget_set.

| Event | Fires when | Properties |
| --- | --- | --- |
| app_opened | First load in a session | signed_in |
| demo_loaded | Sample data loaded | |
| statement_uploaded | Upload submitted | files, has_csv |
| parse_completed | Each file finishes parsing | status, source_app, txn_count (bucket), duration_ms |
| totals_confirmed | "These match my statement" clicked | |
| parse_reported_wrong | "Something looks wrong" clicked | source_app |
| insight_viewed | Dashboard shown for a new dataset | mode (demo, guest or signed-in), months |
| month_changed | Month switcher used | view |
| category_fixed | A category changed | from_category, to_category |
| budget_set / budget_removed | Budget saved or removed | category |
| budget_alert_shown | A warning, over-budget or on-pace alert appears | level, category |
| signed_in | Google sign-in completes | is_new_user |
| data_cleared | Guest clears their data | |
| account_deleted | Signed-in user deletes their account | |

Rules: one random ID per browser session for guests, no person profiles, and the PostHog key comes from an environment variable. Amounts, merchant names and dates are never sent. txn_count uses the buckets in `analytics.bucket()`.

## Testing, deployment and definition of done

**Build order** (commit after each step; stop and show Navya after steps 1, 3 and 6):

1. Write `CLAUDE.md` with the rules from this PRD and a step-by-step plan.
2. Set up the FastAPI app with /parse, /categorize and /demo, plus API tests using synthetic statements.
3. Turn the reference images into design tokens and build the Landing screen only.
4. Build Upload, Check your totals and Dashboard in guest mode, connected to the API.
5. Add Fix categories and Budgets in guest mode.
6. Add Google sign-in, the database, saved data and Delete account.
7. Add PostHog events, then deploy to Vercel and Render with GitHub Actions.

**Tests**

- The existing 8 tests in `tests/test_parsers.py` keep passing.
- API tests for every endpoint, including a wrong password, an empty file and a duplicate upload.
- A test proving that /parse writes nothing to disk or to the database.
- A test proving DELETE /me removes every row for that user.
- One end-to-end test (Playwright) of the demo path: Landing → sample data → Dashboard → fix a category → set a budget.

**Definition of done**

- [ ] Navya's real Google Pay statement shows ₹36,910.23 out and ₹41,772.20 in on Check your totals (Navya runs this test locally; the file is never committed).
- [ ] Every screen works at 375 px wide and on desktop.
- [ ] All text meets WCAG AA contrast, and animations respect reduced-motion settings.
- [ ] Every event in the table appears in PostHog after one click-through.
- [ ] Guest mode writes nothing to the database (checked by test).
- [ ] CI passes on main, and both apps are live on Vercel and Render.
- [ ] The README is updated with the live link, screenshots and how to run it locally.

## Out of scope for this build

Don't build these yet. They're planned for later, once real users are using the core flow.

- Weekly summary email, and the A/B test on how it's worded (loss-framed vs neutral)
- Shareable "UPI Wrapped" card (only 10% of survey respondents asked for it)
- Background job queue for parsing
- Machine-learning categories trained on user fixes
- Paytm and BHIM statement parsers
- Bank account linking, SMS reading, payments, lending or investment advice: never
