# CLAUDE.md — PaisaPulse production build

You're turning the Streamlit prototype into a production web app. The full spec is
[`docs/PRD.md`](docs/PRD.md). Read it before any work. Its Brand foundation, Privacy and
security rules and Definition of done are hard requirements. If something in the PRD is
unclear or conflicts with the design references, ask Navya instead of guessing.

## Repo map

| Path | What it is | Rule |
| --- | --- | --- |
| `paisapulse/` | Parsers, categories, demo data, analytics (tested on a real statement) | Don't change unless a test proves a bug |
| `app.py` | Streamlit prototype, live at paisapulse.streamlit.app | Keep as is, keep it running |
| `tests/` | 8 parser tests + new API tests | All must pass on every commit |
| `api/` | FastAPI app (to build), imports from `paisapulse/` | |
| `web/` | Next.js App Router + TypeScript + Tailwind (to build) | Use only tokens from the shared tokens file |
| `docs/design-references/` | Navya's 13 reference images | Source of fonts, colours and motion |
| Design canvas | https://claude.ai/artifact/94B88LpEQmALyoPyHdpS2t: reference read-out, tokens, animation catalogue, every screen | Approved by Navya 12 Dec 2026 |

## Privacy and security rules (never break, not even temporarily)

1. **Never save uploaded files.** Read PDFs and CSVs in memory, discard after parsing. No temp
   files, no object storage, no logging of file contents.
   - Gotcha: Starlette's `UploadFile` spools to a temp file on disk above 1 MB. `/parse` must
     keep uploads in memory (raise the spool limit above 10 MB or read the raw body), and a
     test must prove nothing touches disk.
2. **Guests store nothing.** Guest data lives only in browser memory (React state, not
   localStorage/sessionStorage/IndexedDB) and is gone when the tab closes.
3. **Signed-in users store parsed transactions only.** No account numbers, no UPI IDs, no
   email or name from Google. Only the columns in the PRD data model.
4. **One-click delete.** `DELETE /me` removes every row for that user (cascade from `users`).
5. **No personal data in analytics or logs.** No amounts, merchant names, payee names or dates
   in events or server logs. Counts go through the same buckets as `analytics.bucket()`.
   Don't log request bodies or exception messages that may contain statement text.
6. **No personal data in URLs.** Request bodies only. (`?month=YYYY-MM` is the one allowed query.)
7. **Secrets stay out of git.** `.env.local`, Vercel/Render settings. Commit only `.env.example`
   with empty values.
8. **Never commit real statements.** Synthetic test data only. `.gitignore` blocks
   `.pdf`/`.csv`/`.xlsx`; don't add exceptions for real files.
9. **HTTPS only**, CORS limited to the frontend's own domain.
10. **Privacy note in plain words**, in the brand voice, following DPDP Act 2023 consent principles.

## Brand voice (all UI copy, errors, empty states)

- **Clarity without guilt.** Honest, warm, light, calm.
- Say what happened, then what to do next: "Food delivery is ₹1,619 over your ₹3,000 budget.
  Want to see which orders?"
- Short sentences, plain English. Hinglish only in headlines and small moments of delight
  ("Paisa gaya kahan?").
- Never "You overspent!", "Oops!", guilt, finance jargon, or exclamation marks in warnings.
- No alarm-red, no flashing.

## UI rules (whatever the images show)

- Mobile first at 375 px, then desktop.
- `prefers-reduced-motion` turns off non-essential animation. No single animation over 400 ms.
- WCAG AA contrast for all text.
- Budget status is never colour alone: progress bar + icon + text label.
- Money: tabular figures, `₹`, Indian grouping (`₹1,23,456`) via `Intl.NumberFormat('en-IN')`.
- Tap targets at least 44 px.
- Fonts must render `₹` — check before using.
- Every screen has an empty, loading and error state. Parsing shows progress text
  ("Reading 225 transactions…"), never a blank screen.

## Design tokens (approved)

- Colour: paper `#F5F2EC`, surface `#FFFFFF`, sunk `#ECE7DE`, line `#DDD6CA`, ink `#171513`,
  ink-2 `#4A4540`, chilli `#E0592A` (fills; ink text on it), chilli-text `#B8431C`.
  Status: on track `#1F6B5C` (bar `#2E8A76`), getting close `#8A5A00` (bar `#E8B340`),
  over `#B8431C` (striped chilli bar), on pace `#5546C8` (bar `#7366E0`).
- Type: Bricolage Grotesque (display, 500/700), Inter (body 400/500/600), `tabular-nums` for money.
  Scale 12 / 13 / 16 / 20 / 24 / 32 / 40 / 64.
- Spacing 4 px base: 4 8 12 16 24 32 48 64 96. Radius 8 / 14 / 20 / 28 / pill.
- Primary CTA only: 2 px ink border + `3px 3px 0` ink offset shadow.
- Motion: fast 120 ms, base 200 ms, slow 320 ms, count-up and bars 360 ms (30 ms stagger);
  ease-out `cubic-bezier(.2,.8,.2,1)`, ease-in-out `cubic-bezier(.4,0,.2,1)`.
  Ambient loops (landing hero only): chips float 4.8 s, dot trail 3.6 s, badge spin 18 s/turn.
- Animation catalogue (full table on the canvas): headline circle draws itself, hero entrance
  stagger, floating payment chips, rising orange dots, spinning "Read in memory" badge,
  CTA lift/press, statement sliding along a dashed track while parsing, totals tick pop + draw,
  dashboard count-ups, bars growing, sliding month pill, category sheet sliding up, toasts,
  card hover lift. Under `prefers-reduced-motion` all of it is off and final states show at once.

## Support contact

Help and "Something looks wrong" point to **navyamathur89@gmail.com** (Navya's choice).

## Analytics

Event names and properties exactly as in the PRD table (same as the prototype). One random ID
per browser session for guests, `$process_person_profile: false`, key from env vars only.

## Working rules

- Commit and push only when Navya asks.
- **Commits are Navya's alone**: author and committer "Navya Mathur", and no `Co-Authored-By`,
  session links or other Claude attribution in commit messages or PR descriptions
  (Navya's instruction, 12 Dec 2026).
- Stop and show Navya after steps 1, 3 and 6.
- Run `pytest -q` before every commit; once `web/` exists, also its type check and lint.
- Don't build anything in the PRD's "Out of scope" list (including Paytm/BHIM parsers).

## Build plan

Status: ✅ done · ⏸ waiting on Navya · ⬜ not started

### 1. Plan ✅ (Navya approved the canvas)
- `docs/PRD.md`, this file, reference images in `docs/design-references/`, design canvas.

### 2. API: /parse, /categorize, /demo ✅
- `api/main.py` (FastAPI), `api/requirements.txt`. Import `pdf_to_text`, `parse_text`,
  `to_dataframe`, `parse_csv`, `categorize`, `demo_transactions` unchanged.
- `POST /parse`: multipart, 1+ files, optional password, 10 MB per file. Merge files, drop
  duplicate `txn_hash`. Returns transactions + summary (count, date range, money in, money out,
  source) + per-file status for `parse_completed`.
- Errors (in brand voice, each with a next step): wrong/missing password, image-only PDF (no
  text extracted), unsupported app (text but no rows), bad CSV columns, empty file, too large.
- `POST /categorize`: transactions + overrides → category + category_source.
- `GET /demo`: `demo_transactions()`, categorised.
- Tests (`tests/test_api.py`, synthetic only): every endpoint, wrong password, empty file,
  duplicate upload, image-only PDF, unsupported app, and /parse writing nothing to disk.
  Synthetic PDFs generated in-test (in memory).
- Speed check: 225 transactions under 3 s.

### 3. Design tokens + Landing ✅ (stop: show Navya)
- Tokens live in `web/src/styles/tokens.css` as a Tailwind v4 `@theme` block. Tailwind's
  default colours, fonts, radii, shadows, easings and animations are reset there, so
  components can only use the agreed tokens. Shared utilities (`cta`, `lift`, `stagger-in`,
  `paper-dots`, `tabular`) are in `web/src/app/globals.css`.
- Landing: "Paisa gaya kahan?", one-line value prop, 3-step how-it-works, privacy promise,
  "Upload statement" + "Try with sample data".

### 4. Upload, Check your totals, Dashboard (guest) ✅
- Upload: drop zone + picker, Google Pay / PhonePe tabs with 3-step guides, password field,
  CSV option, privacy promise next to the button.
- Check your totals: count, range, out, in, source; "These match my statement" /
  "Something looks wrong".
- Dashboard: month switcher (latest default + All months), headline figures, budget alerts,
  categories (largest first), small-payments callout (≤ ₹150 to people), top 10 merchants,
  weekly Mon–Sun trend with partial-week note, money in separate. Count-ups, bars growing.
- Demo path: Landing → Dashboard with made-up-data banner.

### 5. Fix categories + Budgets (guest) ✅
- Fix: grouped by merchant, tap → bottom sheet with the 11 categories, applies to every
  payment to that merchant, dashboard updates instantly.
- Budgets: on track (<80%), warning (80–99%), over (≥100%), on pace to go over (statement
  ends before month end and projection > limit). Bar + icon + label.

### 6. Google sign-in, database, saved data, Delete account ✅ (built against a local Postgres; real Google keys + Neon connect at deploy)
- Auth.js Google provider; API verifies the Google ID token, stores only `google_sub`.
- Postgres on Neon: `users`, `transactions`, `category_overrides`, `budgets`, cascade deletes.
- `/me/overrides`, `/me/budgets`, `/me/statements`, `/me/transactions?month=`, `DELETE /me`.
- Account screen + privacy note. Tests: DELETE /me removes every row; guest flow writes
  nothing to the DB.

### 7. PostHog, CI, deploy 🟡 (code done; going live needs Navya's accounts)
- Done: every PRD event via `web/src/lib/analytics.ts` (memory-only PostHog, no profiles,
  checked by `web/e2e/analytics.spec.ts`), `.github/workflows/ci.yml`, `render.yaml`, README.
- Left: Neon database, Google OAuth client, PostHog project, Render + Vercel set up by Navya;
  then the live link in the README and Navya's real-statement check.
- All PRD events from the frontend (`posthog-js`), no statement data.
- GitHub Actions: pytest, `tsc --noEmit`, lint, Playwright demo-path E2E
  (Landing → sample data → Dashboard → fix a category → set a budget).
- Vercel (`web/`), Render (`api/`). README: live link, screenshots, run locally.

## Run it locally

```bash
pip install -r requirements-dev.txt
python -m pytest -q                      # 58 tests: 8 parser, 38 API, 12 accounts (needs a Postgres, below)
cd web && npm run e2e                    # Playwright builds the app, starts both servers, runs demo + account paths
```

Tests and local runs use a throwaway Postgres on port 5433 with databases `paisapulse` and
`paisapulse_test` (override with `TEST_DATABASE_URL` / `E2E_DATABASE_URL`):

```bash
initdb -D /tmp/pp-pg -A trust -U postgres && pg_ctl -D /tmp/pp-pg -o '-p 5433' start
createdb -h 127.0.0.1 -p 5433 -U postgres paisapulse && createdb -h 127.0.0.1 -p 5433 -U postgres paisapulse_test
uvicorn api.main:app --reload --port 8000
```

```bash
cd web && npm install
npm run dev                              # http://localhost:3000
npm run lint && npm run typecheck && npm run build
```

Next.js here is 16.x: read `web/node_modules/next/dist/docs/` before using an API you're
unsure of (Cache Components and Partial Prefetching are on; routes stay mounted in
`<Activity>` when you navigate away).

## Decisions made while building

- `/parse` refuses requests without a Content-Length or over 50.25 MB before reading the body,
  and raises Starlette's spool limit above that, so uploads never roll over to a temp file.
  `tests/test_api.py::test_parse_writes_nothing_to_disk` fails if this is undone (checked).
- Max 5 files per upload, 10 MB each. Errors come back as `{code, message, next_step}` in
  the brand voice; a Paytm statement gets its own message.
- The API keeps its own copy of the analytics buckets (`api/buckets.py`) with a parity test
  against `paisapulse.analytics.bucket()`, so Streamlit stays out of the API build.
- Guest data lives in a React context (`web/src/lib/store.tsx`), never in web storage or
  cookies; the e2e test asserts both are empty. Fixes update every payment to that merchant
  in place and are sent with every later /categorize call.
- Dashboard numbers come from pure functions in `web/src/lib/insights.ts` and budget states
  from `web/src/lib/budgets.ts`, using the prototype's rules (average per day over the days
  the view covers; pace = spend so far / last day x days in month).
- Charts are plain token-styled bars, not Recharts/Visx: two simple bar charts didn't justify
  a chart library, and these animate and read as text for screen readers. Easy to swap.
- The month switcher shows the latest three months plus "All months"; older months are in a
  select next to it.
- Account is a guest version for now (clear everything + privacy note); sign-in is step 6.
- Next 16 keeps visited routes mounted but hidden (`<Activity>`), so tests must look for
  visible elements only.
- Sign-in: Auth.js (v5) Google provider with `openid` scope only. The JWT session keeps
  Google's `sub`, the ID token and a refresh token; name, email and picture are dropped in the
  `jwt` callback. The API verifies the ID token with `google-auth` and stores only `sub`.
- Guests get no cookies at all: the sign-in session (which makes Auth.js set CSRF cookies) is
  only loaded when `/api/signed-in` sees a session cookie. The e2e test checks this.
- Google sign-in leaves the page, so guest data can't follow you into an account: the Account
  screen says to sign in first, then upload. Saving happens on "These match my statement".
- A fake login exists for local/CI end-to-end tests only: `PP_TEST_AUTH_SECRET` on the API
  (refused when `PP_ENV=production`) plus `AUTH_TEST_LOGIN=1` and
  `NEXT_PUBLIC_AUTH_TEST_LOGIN=1` on the web build. Never set these on Vercel or Render.
- Every API error has one shape, `{"error": {code, message, next_step}}`, and validation and
  server errors never echo request data back.
- Tested: /parse, /categorize and /demo write nothing to the database; DELETE /me removes
  every row for that user and nobody else's.

## Open questions for Navya

1. **`analytics.bucket()` imports Streamlit.** `paisapulse/analytics.py` imports `streamlit`
   at the top, so using it from the API pulls Streamlit into the Render build. Proposal: the
   API returns the bucket label using a copy of the thresholds, plus a test that asserts the
   copy matches `analytics.bucket()` for every boundary. `paisapulse/` stays unchanged.
