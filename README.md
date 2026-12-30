# PaperTrail

Order tracking and daily work prioritization for official document processing (Globeia engineering internship take-home assignment).

- **Live application:** https://papertrail-ysfz.vercel.app/
- **Repository:** https://github.com/shubham-8863/Papertrail
- **Demo video:** _--_

---

## 1. Project Overview

PaperTrail helps an operations team replace spreadsheet-based tracking for official document orders (police certificates, apostilles, and fingerprinting). Spreadsheets make overdue orders hard to spot early and force customers to email for status updates.

The application provides two main interfaces:

1. **Operations dashboard (`/`) and order details (`/orders/[reference]`):** Shows all orders, SLA due dates, mutually exclusive risk statuses (`Late`, `At risk`, `On track`, `Delivered`), independent stage/SLA filters, a daily top-10 work queue with a separate blocked list, stage/hold transition controls, and an audit history per order.
2. **Customer tracking portal (`/track`):** Lets customers look up their order status in plain language using their order reference and email address, exposing only an explicit privacy-safe allowlist of fields.

> All names, emails, and orders in this repository are fictional sample data. This is a take-home demonstration app, not production-ready software.

---

## 2. Quick Start

### Prerequisites

- **Node.js** `22.x` (developed and tested on `v22.12.0`) and **npm**
- A fresh, dedicated local or development **PostgreSQL** database (e.g., a new Neon project or local PostgreSQL instance)

> **Warning:** Run `npm run setup` only against a fresh, dedicated local or development database. Do not point it at shared or production databases, and do not use credentials from the deployed demo environment.

### Environment Configuration

Before running setup, copy [`.env.example`](.env.example) to `.env` and fill in your own PostgreSQL connection string:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
REFERENCE_DATE="2027-01-11"
```

- `DATABASE_URL` (required): Connection string for your fresh PostgreSQL database.
- `REFERENCE_DATE` (optional): Simulated business "today" date in `YYYY-MM-DD` format. Defaults to `2027-01-11` (Monday) in [`src/lib/config.ts`](src/lib/config.ts) when unset.

### Run the App and Default Tests (3 Commands)

After cloning and creating `.env`:

```bash
npm ci
npm run setup
npm run dev
```

What each command does (verified against [`package.json`](package.json)):

- `npm ci` — installs locked dependencies cleanly.
- `npm run setup` — runs `prisma generate && prisma db push && prisma db seed && vitest run` (generates Prisma Client, pushes the schema, seeds the 12 sample orders idempotently, and runs the 78 default automated tests).
- `npm run dev` — starts the local Next.js server at `http://localhost:3000` (customer portal at `http://localhost:3000/track`).

To run the default tests alone without any database configured, use `npm test`.

---

## 3. Demo Access

The public deployment at https://papertrail-ysfz.vercel.app/ uses **fictional data** and an **unauthenticated shared demonstration database** (no login is required). Please avoid leaving permanent edits to the sample orders when exploring it.

- **Operations dashboard:** Open `/` to inspect global counts, filter orders by stage and SLA status, view the daily work queue, or open an order (for example, `PT-1009`) to check hold details and audit history.
- **Customer tracking portal:** Open `/track` and try this fictional order:
  - **Reference:** `PT-1001`
  - **Email:** `asha.menon@example.com`

Other orders from [`data/orders.json`](data/orders.json) illustrate different states (such as `PT-1003` for email normalization, `PT-1004` on hold without exposing the internal reason, and `PT-1005` delivered).

---

## 4. Technology Choices

| Tool | Why it was chosen for PaperTrail |
| --- | --- |
| **Next.js (App Router)** | Keeps UI pages and backend API routes (`src/app/api/**`) in one TypeScript codebase with straightforward dynamic rendering (`force-dynamic`) and Vercel deployment. |
| **TypeScript** | Strict typing enforces stage enums, DTO allowlists, and discriminated transition results across domain, backend, and UI layers. |
| **PostgreSQL (Neon)** | Relational integrity for orders and audit history, native `DATE` columns (`@db.Date`) to avoid timestamp timezone drift, and isolated database branches for safe integration testing. |
| **Prisma (`6.19.3`)** | Clear declarative schema, typed queries, `$transaction` support, and conditional `updateMany` for optimistic concurrency. |
| **Zod (`3.25.76`)** | Runtime validation and normalization of API inputs, query filters, and seed JSON with `.strict()` object checking to block unexpected fields. |
| **Vitest (`3.2.7`)** | Fast unit, mocked route/service, and opt-in PostgreSQL integration tests using the same `@/*` path alias as Next.js. |
| **Tailwind CSS (`4.2.0`)** | Utility styling for a clean, compact internal operations UI without pulling in a large component library. Pinned to `4.2.0` to avoid an ESM compatibility error in Next.js 15 webpack builds. |
| **Vercel** | Zero-config deployment for Next.js App Router with environment variable management. |

---

## 5. Architecture & Key Implementation Decisions

### Layer Separation

Business rules live in pure TypeScript modules under `src/domain/` with no imports from Next.js, React, Prisma, or `process.env`. This keeps rules deterministic, testable without a database, and easy to explain or modify.

```text
Browser (React / Tailwind)
  │  /, /orders/[reference], /track
  ▼
API Route Handlers (src/app/api/**)
  │  HTTP handling, Zod validation, no-store headers, error mapping
  ▼
Services (src/services/)
  │  order.service.ts, tracking.service.ts
  ├──► Pure Domain Logic (src/domain/)
  │      dates.ts, sla.ts, transitions.ts, prioritization.ts
  │      (no Next.js, React, Prisma, or env imports)
  └──► PostgreSQL via Prisma (prisma/schema.prisma, src/lib/prisma.ts)
         Order, OrderHistory (onDelete: Restrict, indexed on [orderId, createdAt])
```

### Key Implementation Files

- **Config & DB:** [`prisma/schema.prisma`](prisma/schema.prisma), [`prisma/seed.ts`](prisma/seed.ts), [`src/lib/prisma.ts`](src/lib/prisma.ts), [`src/lib/config.ts`](src/lib/config.ts)
- **Domain:** [`src/domain/dates.ts`](src/domain/dates.ts), [`src/domain/sla.ts`](src/domain/sla.ts), [`src/domain/transitions.ts`](src/domain/transitions.ts), [`src/domain/prioritization.ts`](src/domain/prioritization.ts), [`src/domain/types.ts`](src/domain/types.ts)
- **Validation & API helpers:** [`src/lib/validation.ts`](src/lib/validation.ts), [`src/lib/api-response.ts`](src/lib/api-response.ts), [`src/lib/api-types.ts`](src/lib/api-types.ts)
- **Services:** [`src/services/order.service.ts`](src/services/order.service.ts), [`src/services/tracking.service.ts`](src/services/tracking.service.ts)
- **API Routes:** [`src/app/api/orders/route.ts`](src/app/api/orders/route.ts), [`src/app/api/orders/[reference]/route.ts`](src/app/api/orders/[reference]/route.ts), [`src/app/api/orders/[reference]/transition/route.ts`](src/app/api/orders/[reference]/transition/route.ts), [`src/app/api/track/route.ts`](src/app/api/track/route.ts)
- **UI:** [`src/components/OperationsDashboard.tsx`](src/components/OperationsDashboard.tsx), [`src/components/WorkQueue.tsx`](src/components/WorkQueue.tsx), [`src/components/OrderDetailClient.tsx`](src/components/OrderDetailClient.tsx), [`src/components/AuditHistoryList.tsx`](src/components/AuditHistoryList.tsx), [`src/components/CustomerTrackingClient.tsx`](src/components/CustomerTrackingClient.tsx)

### Important Decisions

- **Dynamic SLA & derived values:** Due dates, risk statuses, and work-queue rankings are computed on demand rather than stored in PostgreSQL, so changing `REFERENCE_DATE` updates all views immediately.
- **Working-day calendar & targets:** Working days are Monday–Friday (public holidays ignored per brief), with Day 1 strictly after `receivedOn`. Dates use `@db.Date` and strict UTC parsing to reject invalid calendar dates (e.g., `2027-02-29`). Service targets live in [`src/domain/sla.ts`](src/domain/sla.ts): `POLICE_CERT` = 10, `APOSTILLE` = 7, `FINGERPRINT` = 3 working days.
- **Risk & holds:** Statuses are mutually exclusive (`DELIVERED`, `LATE`, `AT_RISK`, `ON_TRACK`). `LATE` is undelivered and past due; `AT_RISK` is undelivered and due today through the next 2 working days inclusive. `ON_HOLD` does not pause the SLA clock, and `neededBy` affects prioritization only.
- **Server-enforced transitions:** Orders advance one step at a time (`RECEIVED → DOCS_CHECKED → SUBMITTED → ISSUED → DELIVERED`). Invalid moves (skipping, reversing, re-holding, advancing from `ON_HOLD`, releasing a non-held order, or editing `DELIVERED`) are rejected with HTTP `422`.
- **Holds, releases & audit history:** New holds require a trimmed, non-empty reason and record `heldFrom`. Releasing a hold restores `heldFrom`, clears active hold fields on `Order`, and preserves the previous trimmed reason in the `RELEASE_HOLD` history entry (or `null` when missing/blank, as in `PT-1009`).
- **Actor & input validation:** Every mutation requires a trimmed, non-empty `actorName`. Zod (`400`) and domain validation (`422`) reject Unicode control/formatting characters (`/[\p{Cc}\p{Cf}]/u`) while allowing international names, spaces, hyphens, and apostrophes. Hold reasons also reject NUL (`\u0000`) bytes.
- **Atomic updates & optimistic concurrency:** `Order.version` guards against lost updates. Inside `prisma.$transaction`, a conditional `updateMany({ where: { id, version: expectedVersion }, data: { ..., version: { increment: 1 } } })` throws `409 VERSION_CONFLICT` if `count !== 1`, then writes one `OrderHistory` row.
- **Separate timestamps:** `Order.stageSince` uses the configured `REFERENCE_DATE`; `OrderHistory.createdAt` records actual UTC wall-clock time.
- **Customer tracking privacy:** `/api/track` uses `POST` (keeping email out of the URL), normalizes both inputs, queries with a minimal Prisma `select`, returns identical generic `404` responses on any mismatch, and projects an explicit 7-key allowlist with `Cache-Control: no-store`. `estimatedTargetDate` is `null` for delivered and overdue orders. Internal hold reasons, emails, operator names, history, IDs, versions, and priority data are excluded.

---

## 6. Sample Data Decisions

The original 12-record fixture in [`data/orders.json`](data/orders.json) is preserved verbatim. Rather than silently rewriting untidy or ambiguous data, the following explicit decisions were made (documented in [`docs/DECISIONS.md`](docs/DECISIONS.md)):

- **`PT-1003` (`"Mei.Tanaka@Example.com "`):** Normalized with `trim().toLowerCase()` during seeding (`mei.tanaka@example.com`) and customer lookup, while leaving the source JSON unchanged.
- **`PT-1007` and `PT-1008` (duplicate-looking records):** Kept as two separate orders because they have distinct unique references and could represent two legitimate requests for the same customer. Silently dropping one could lose a real order.
- **`PT-1009` (`ON_HOLD` with `holdReason: null`):** Preserved as `null` rather than fabricating a historical reason. Operations views display an explicit missing-reason indicator (`Not recorded (legacy sample data)`), and operators are still permitted to release the hold. All new holds strictly require a trimmed, non-empty reason.
- **`PT-1006` (`receivedOn: 2027-01-02`, Saturday) & holiday dates:** Day 1 begins on Monday `2027-01-04` (due `2027-01-15`). Dates spanning Christmas/New Year's Day count as normal working days per the assignment brief.
- **No fabricated audit history:** Seeded orders start with `0` `OrderHistory` entries, and the UI states this clearly rather than inventing synthetic import events.

---

## 7. Part 2 — Daily Work Prioritization

To pick 10 orders out of 40 open orders at 9 am, [`buildWorkQueue`](src/domain/prioritization.ts) builds a deterministic top-10 queue plus a separate blocked list (always shown above the table, unaffected by filters).

**How it picks and why:** Delivered orders are excluded, and `ON_HOLD` orders go into the blocked list so they do not consume capacity. Each actionable order's effective deadline is the earlier of its SLA due date and the customer's `neededBy` date (if set). Actionable orders are sorted ascending by effective deadline, SLA due date, `stageSince` (longest waiting in the current stage), and order reference. The top 10 include a short reason and next action. Deterministic rules were chosen over ML or arbitrary weights so every ranking is transparent, repeatable, and easy to adjust.

**Where it picks badly:** It assumes roughly equal effort per order and ignores external dependencies, so a quick `ISSUED` delivery could sit behind a slow `SUBMITTED` police certificate awaiting an authority.

**Question before building more:** Is daily capacity measured by order count, staff hours, or effort per stage/service?

---

## 8. Testing and Verification

### Commands

```bash
npm test              # 78 default unit & mocked tests (no live database required)
npm run typecheck     # TypeScript strict check (tsc --noEmit)
npm run lint          # ESLint
npm run build         # prisma generate && next build
npm run test:integration  # 2 opt-in PostgreSQL integration tests (isolated DB required)
```

### Default Suite (78 Tests, No Live DB Needed)

Configured in [`vitest.config.ts`](vitest.config.ts) to exclude `tests/integration/`:

| Test file | Count | Coverage |
| --- | --- | --- |
| `tests/dates.test.ts` | 9 | Strict `YYYY-MM-DD` parsing, invalid dates, weekend/month/year/leap-year edges, UTC safety |
| `tests/sla.test.ts` | 10 | Service targets, weekend receipts, weekend-crossing at-risk window, `DELIVERED`, `ON_HOLD`, `neededBy` |
| `tests/transitions.test.ts` | 15 | Valid advances/holds/releases, hold-reason preservation, `PT-1009`, terminal `DELIVERED`, actor validation |
| `tests/sample-orders.test.ts` | 3 | All 12 sample orders and counts against `2027-01-11` (`12` total, `11` open, `4` late, `4` at risk, `3` on track, `1` delivered, `2` on hold) |
| `tests/prioritization.test.ts` | 14 | Effective deadline, blocked separation, missing hold reasons, tie-breaking, 40-order cap, determinism |
| `tests/order-service.test.ts` | 14 | Mocked Prisma: filters, filter-independent queue, Zod validation, `400`–`500` mapping, hold release, NUL/control rejection |
| `tests/tracking.test.ts` | 9 | Mocked Prisma: normalization, 7-key allowlist, `ON_HOLD` copy, generic `404`, `null` estimates, `REFERENCE_DATE` |
| `tests/ui-helpers.test.ts` | 4 | UTC date/timestamp formatting, filter query builder, API error extraction |

### Integration Suite (2 Tests, Opt-In Isolated PostgreSQL)

Configured in [`vitest.integration.config.ts`](vitest.integration.config.ts) and run with `npm run test:integration`:

- **Database isolation:** [`tests/integration/db-isolation.ts`](tests/integration/db-isolation.ts) requires both `TEST_DATABASE_URL` and `DATABASE_URL`, compares normalized host/port/database (stripping Neon's `-pooler` suffix), and fails closed if endpoints match or cannot be verified. Credentials are never logged.
- **Schema prerequisite:** The test database must already have the `Order` and `OrderHistory` tables applied; the suite does not push schema or seed data.
- **Optimistic concurrency:** Runs two concurrent `transitionOrder` calls with `expectedVersion: 0` against one test order. Verifies one succeeds, one returns `409 VERSION_CONFLICT`, version increments once (`1`), and one history entry is stored.
- **Transaction rollback:** Uses a test-only `Proxy` inside `vi.mock("@/lib/prisma", ...)` (no production hooks or weakened validation) to throw on `orderHistory.create` after the real `order.updateMany` runs inside PostgreSQL's `$transaction`. It captures the uncommitted update (`DOCS_CHECKED`, `version: 1`) inside the transaction and confirms PostgreSQL rolls back to `RECEIVED`, `version: 0`, and `0` history rows. Because input validation rejects NUL bytes before database execution, this uses a test-only injected failure rather than a database-side constraint violation.
- **Cleanup:** Deletes only the uniquely prefixed `IT-*` rows it created (history first, then orders), verifies zero remain, and disconnects Prisma.

### Deployment Verification

The live Vercel deployment (https://papertrail-ysfz.vercel.app/) was verified through read-only smoke checks in an incognito browser against the fictional sample data. Live production mutations and comprehensive security/penetration testing were not performed against the public demo deployment.

---

## 9. New Technology and Learning

The stack uses **Prisma (`6.19.3`)** and **Neon PostgreSQL**, covering these concepts in the implementation:

- Defining relational models, enums, `@db.Date` columns, and indexes (`@@index([orderId, createdAt])`) in [`prisma/schema.prisma`](prisma/schema.prisma), and generating the typed Prisma Client.
- Managing a `globalThis` singleton in [`src/lib/prisma.ts`](src/lib/prisma.ts) to avoid exhausting connections during Next.js hot reload.
- Running atomic multi-step mutations inside `prisma.$transaction`.
- Implementing optimistic concurrency with a conditional `order.updateMany({ where: { id, version } })` check and `version: { increment: 1 }`.
- Using an isolated Neon database branch (`TEST_DATABASE_URL`) and understanding pooler vs direct connection endpoints.

Prisma and Neon PostgreSQL were both new to me before this assignment. Having previously worked primarily with the MERN stack, I wanted to explore relational database design and type-safe database access.

I learned through AI-assisted explanations, implementation, debugging and testing. One area I worked through was understanding the different responsibilities of Prisma Client generation, schema synchronization and migrations. This helped me understand the database setup workflow and simplify the setup process for the evaluator.

I also explored how concurrent updates could lead to inconsistent order states. Working with optimistic concurrency and database transactions helped me understand how to prevent conflicting updates and keep order changes consistent with their audit history.

Using a separate Neon database branch allowed me to verify concurrency and transaction rollback against real PostgreSQL without affecting the main application database.

My biggest takeaway was that database integration involves more than storing and retrieving records. It also requires careful consideration of data consistency, failure handling and concurrent operations.

---

## 10. AI Usage and Verification

This project made substantial use of AI-assisted development tools (**ChatGPT, Claude, Antigravity, GitHub Copilot, and Gemini**) across the workflow:

- **Planning and architecture:** Breaking work into phases, identifying ambiguous rules and untidy sample-data cases (`docs/DECISIONS.md`), and designing layer boundaries.
- **Implementation assistance:** Drafting domain modules, Prisma schema/seed script, Zod schemas, API routes, services, and React components.
- **Independent code review:** Reviewing transition history behavior, customer tracking edge cases, actor-name validation, and isolation checks.
- **Test generation:** Writing unit, mocked route/service, and PostgreSQL integration tests.
- **Debugging and verification:** Diagnosing the Tailwind CSS `4.3.5` / `magic-string` ESM build error in Next.js 15 webpack, TypeScript parent `node_modules/@types` leakage, and Windows Prisma DLL lock behavior during rebuilds.

**How AI output was checked:** Code was reviewed manually, and checks (`npm run typecheck`, `npm run lint`, `npm run build`, automated tests, and read-only browser smoke tests) were run at development checkpoints, finishing with 78 default tests, 2 PostgreSQL integration tests, and a verified incognito deployment check.

**Genuine AI mistakes caught and corrected:**
- **Gemini prioritization tie-break expectation:** Gemini initially produced an incorrect expected ordering for a prioritization tie-break test in the Part 2 suite. The expected ordering was caught and corrected against the implemented deterministic ranking rules (`effectiveDeadline → dueDate → stageSince → reference`).
- **Build & type-narrowing issues:** During scaffolding, an initial `tailwindcss@4.3.5` install broke `next build` with `ERR_REQUIRE_ESM` (resolved by pinning `4.2.0`), and a `tracking.service.ts` boolean check (`isOnHold`) failed TypeScript narrowing until switched to `order.stage === "ON_HOLD"`.

Additional phase-by-phase notes are tracked in [`docs/AI_LOG.md`](docs/AI_LOG.md).

---

## 11. Known Limitations & What I Would Do Next

### Current Limitations

- **No authentication or RBAC:** The operations dashboard and transition API are unauthenticated; `POST /api/track` uses reference + email lookup, which is a demo-level control, not production authentication.
- **Self-reported operator names:** `actorName` is a typed string rather than a verified user identity.
- **No rate limiting:** Customer tracking has no rate limiting or abuse protection against brute-force lookup attempts.
- **No committed Prisma migrations:** The repository currently uses `prisma db push` (no `prisma/migrations/` directory).
- **Simplified prioritization:** Assumes roughly equal effort per order and does not model external authority turnaround or staff specialization.
- **Public holidays ignored:** By assignment specification, working days are strictly Monday–Friday.
- **Integration test prerequisites:** `npm run test:integration` requires an isolated, pre-provisioned PostgreSQL database configured via `TEST_DATABASE_URL`, and its rollback test injects failure at the Prisma `orderHistory.create` call rather than via a DB-side constraint violation.
- **Deferred dependency audit warnings:** `npm audit` reported transitive advisories whose applicable remediation requires further investigation. Potentially breaking upgrades were deferred to preserve the tested submission.
- **Fictional data only:** The live deployment uses the invented 12-order sample dataset.

### With Additional Time

1. Add proper authentication and role-based access control for operations staff, binding audit `actorName` to verified accounts.
2. Add rate limiting and structured monitoring/alerting on `/api/track` and mutation endpoints.
3. Introduce committed SQL migrations (`prisma migrate`) and CI automation running typecheck, lint, unit tests, and integration tests against an ephemeral PostgreSQL branch.
4. Refine Part 2 capacity modeling with the operations team (order effort weights, staff hours, and external-authority follow-up cadences).
5. Support configurable regional public holiday calendars in `src/domain/dates.ts`.
6. Investigate the reported `npm audit` advisories and safely evaluate any required dependency upgrades.

- **Time spent:** _--_
