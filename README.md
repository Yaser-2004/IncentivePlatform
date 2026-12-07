# Learningshala — Next.js

Next.js 16 App Router, React 19, TypeScript, Lucide icons and persistent SQLite. The dashboard preserves the reference layout and includes gold, emerald and amber achievement medals. Node 22.13+ is required.

## Run

Open PowerShell in this folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\start-demo.ps1
```

Open http://127.0.0.1:3000. Sign in as `rahul@learningshala.test` with `Learningshala-local-2026!`. The administrator is `admin@learningshala.test` with the same development password.

Manual setup:

```powershell
npm ci
$env:DEMO_MODE = '1'
$env:DEMO_PASSWORD = 'Learningshala-local-2026!'
npm run dev
```

Seeding only runs on an empty database. Changing DEMO_PASSWORD does not change existing passwords. Data persists in `data/learningshala.sqlite`; DB_PATH selects a separate database. Keep DEMO_MODE=1 when using fixtures so the development banner stays visible. Never use these accounts in production.

## Build and test

```powershell
npm test
npm run typecheck
npm run build
npm start
```

The scripts run Next.js directly. Both development and production servers bind to 127.0.0.1. The standalone HTTP server and imperative frontend have been removed.

## Structure

- `app/`: App Router layout, page, loading UI and shared CSS design tokens.
- `components/dashboard.tsx`: React state, sign-in, date filters and dashboard composition.
- `components/dashboard-parts.tsx`: badges, progress bars, native dialogs, chart, activity and leaderboard components.
- `lib/types.ts`, `lib/client.ts`: typed dashboard contract and centralized API client.
- `app/api/[...path]/route.ts`: dynamic Node-runtime GET/POST route handlers.
- `lib/api.js`: authenticated request handlers, team scope, CSRF/origin protection and administrator ingestion/verification.
- `lib/server.ts`: server-side database/API initialization cached across development reloads.
- `db.js`, `migrations/001_initial.sql`: schema, constraints, indexes, salted scrypt hashing and transactions.
- `services.js`: verified reward ledger, XP levels, badges, metrics and team rankings.
- `seed.js`: illustrative development fixtures and configurable reward rates.
- `test/dashboard.test.js`: business logic and HTTP integration checks using the same handler as Next.js.

## API

- POST /api/login: email/password; returns CSRF token and HttpOnly SameSite session cookie.
- GET /api/session: current identity and CSRF token.
- POST /api/logout: invalidates the session.
- GET /api/dashboard/overview?start=2026-12-01&end=2026-12-31: authenticated dashboard.
- POST /api/activities: administrator-only ingestion; sourceId, userId, kind, occurredAt, description. Status starts pending.
- POST /api/activities/:id/verify: administrator-only status verified or rejected.

Mutations require the session cookie and X-CSRF-Token. User ID overrides on the dashboard are refused. Administrators are restricted to their team. Duplicate source IDs return 409. Verification atomically writes rewards, badge unlocks and audit records; repeat verification is idempotent and finalized records cannot be changed.

## Calculation semantics

Only verified activities earn rewards. Money is stored in integer paise in an immutable ledger at the rate applicable to verification. Pending incentives use current rates; rejected events earn nothing. Activity kinds are call, connected, lead, followup, application and admission, each supplied as a distinct source event.

Targets cover whole calendar months touched by a range, without prorating. Trends show four equal intervals and cumulative verified counts. XP and badges are lifetime values. Level progress measures progress within the current level. Consistency is a historical six-day streak. Team leaderboard ties sort by name, then ID.

Potential uses the greater of actuals and targets at each current rate plus the next milestone bonus. It is a projection, never a payout. Milestone bonuses are not paid automatically until eligibility policy is supplied. No approved payout is fabricated. Fixture totals follow calculations rather than forcing all screenshot values to match. Fixtures span the full December 2026 month.

## Verification

- Next.js production build passed, including TypeScript compilation.
- All three test groups passed: reward verification/idempotency, filtering/empty results/lifetime XP, and HTTP authentication/authorization/CSRF/date validation/logout invalidation.
- Production Next.js server started successfully.
- Browser checks confirmed sign-in, database-backed dashboard rendering, chart switching by keyboard, achievement details, and date filtering into an empty period. No console errors were reported in the inspected flow.
- Responsive CSS is included; dedicated mobile viewport testing has not been performed.

Route handlers follow the official Next.js convention: https://nextjs.org/docs/app/getting-started/route-handlers.

## Remaining production dependencies

This is a working local foundation, not a production deployment. Supply real CRM/dialler adapters, identity/account provisioning/password recovery, approved incentive rules, bonus eligibility, payout approval/settlement, rule administration, notification delivery, backups and operational monitoring.

Future modules are not separately implemented. Navigation opens available dashboard details; Challenges identifies its planned scope. Inter is used when installed with Segoe UI as an offline fallback. Icons use Lucide React.

SQLite requires a persistent filesystem; migrate the database before ephemeral serverless deployment. Configure HTTPS and COOKIE_SECURE=1, replace process-local per-account login limiting with shared account/IP limiting, and add versioned migrations for future schema changes. Node 22 labels built-in SQLite experimental.

Environment: DEMO_MODE, DEMO_PASSWORD, DB_PATH, COOKIE_SECURE, PORT. Never commit real credentials or database files.

## Clean dashboard redesign

The dashboard now uses the supplied white-sidebar reference: a fixed account header, XP standing card, incentive accrual sparkline, compact KPI cards, milestone ring, bordered leaderboard rows and simple colored badge tiles. `components/dashboard-view.tsx` owns this layout; `app/dashboard.css` contains its styles. CSV export and sidebar collapse are included.

The added `insights` API fields calculate best verified streak, verification rate, pending admissions and cumulative earned incentive series from SQLite. These are labelled according to their actual meaning rather than copying illustrative audit-quality or payout-multiplier claims from the reference. XP standing now displays total XP divided by the next tier threshold; the API still also exposes within-level progress.

Redesign validation: four test groups passed, TypeScript passed, desktop and mobile layouts were inspected, and sidebar collapse and badge dialogs were exercised. Mobile content width matched the viewport with no page-level horizontal overflow. A stale development API-handler cache was fixed by retaining the database connection while rebuilding handlers on module reload.

## Incentives module

Open `/incentives` or use Incentives in the sidebar. It shares the compact navigation and Plus Jakarta Sans typography with the dashboard. The page includes earned/pending/approved/potential cards, expandable ledger-backed breakdowns, configured bonus slabs, university rule cards, searchable transactions, status filters, six-row pagination, audit dialogs and a CSV Statement download for the selected period.

The new authenticated GET routes are:

- `/api/incentives/overview?start=YYYY-MM-DD&end=YYYY-MM-DD`
- `/api/incentives/transactions?start=YYYY-MM-DD&end=YYYY-MM-DD&status=all&q=&page=1`
- `/api/incentives/transactions/:id/audit`
- `/api/incentives/statement?start=YYYY-MM-DD&end=YYYY-MM-DD`

All routes scope data to the session user. Search covers descriptions, source IDs, transaction IDs, student names/references and university names. Earned totals are the same immutable ledger values used by the dashboard, including historical rates. Pending estimates use current rates. Approved payable excludes paid entries; both approved and paid amounts remain subsets of earned totals. Date filters refer to activity dates, not payout dates. Statements include all matched period transactions regardless of the table's status/search filters, with explicit status columns and CSV formula-injection protection.

Migration `002_incentives.sql` adds university configuration, optional student/university activity metadata, payout records and payout audit records without rewriting existing activity or financial data. A migration ledger now tracks schema application. The dashboard's database connection also applies outstanding migrations during development reloads.

University rules, student metadata and payout confirmations have not been supplied, so their empty states and zero payout totals are intentional. University cards display configured eligibility/rates; university bonuses are not automatically credited. Populate these tables through a trusted administration/import workflow when policies and real source records are available. The screenshot's sample student names, partner rates, slab thresholds and payout claims were not copied into production records. Existing configured rates and slabs remain authoritative. The Adjusted filter currently returns no records because a monetary adjustment workflow is not configured. This counsellor page does not execute or approve payments.

Incentives validation: production build and all seven test groups passed. Browser checks confirmed navigation in both directions, formula expansion, status filtering, ID search, pagination, audit details and a successful CSV download. Mobile content width matched its viewport. No browser console errors were reported in the checked flow.
