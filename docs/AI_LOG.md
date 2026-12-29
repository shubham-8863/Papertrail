# AI Log

Factual record of AI contributions, candidate verification, and corrections. Do not fabricate entries, errors, or verification steps.

## Entries

### 2026-12-29 — Project Initialization

- **Scope requested:** Inspect workspace, create `AGENTS.md` and five `docs/` files, verify Node.js/npm/Git versions, and report environment concerns.
- **AI contributions:**
  - Inspected workspace directory (confirmed empty) and checked Node.js (`v22.12.0`), npm (`11.7.0`), and Git (`2.47.1.windows.2`) versions.
  - Created `AGENTS.md`, `docs/REQUIREMENTS.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/AI_LOG.md`, and `docs/INTERVIEW_NOTES.md`.
  - Flagged OneDrive sync path, missing `.git` directory, and Node.js version verification note for upcoming scaffolding.
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** Candidate moved workspace out of OneDrive to `c:\Users\shiva\Projects\papertrail` before the next task.

### 2026-12-29 — Requirements, Sample Data & Ambiguity Analysis

- **Scope requested:** Populate `docs/REQUIREMENTS.md`, create `data/orders.json` with exact 12 supplied records, add requirement traceability checklist, record pending ambiguous rules/data issues in `docs/DECISIONS.md`, verify JSON integrity, and update `docs/PROGRESS.md` and `docs/AI_LOG.md`. No scaffolding, dependencies, DB setup, or business logic.
- **AI contributions:**
  - Populated `docs/REQUIREMENTS.md` with the complete Globeia assignment brief, placement-team deadline (`2026-12-30 13:00 IST`), college-email submission requirement, assessment rubric, and requirement traceability checklist (`FR-01`–`FR-12`, `BR-01`–`BR-08`, `P2-01`–`P2-02`, `NFR-01`–`NFR-03`, `SUB-01`–`SUB-11`).
  - Created `data/orders.json` preserving all 12 records verbatim (including `PT-1003` trailing space/mixed-case email, `PT-1007`/`PT-1008` duplicate-looking fields, `PT-1009` missing `holdReason`, and `PT-1006` Saturday `receivedOn`).
  - Ran a Node.js verification script checking JSON parsing, count (`12`), unique references (`12`), exact object keys, duplicate non-reference content (`PT-1007` and `PT-1008`), date weekdays, and working-day due dates relative to `2027-01-11`.
  - Documented 19 pending decisions (`P-001`–`P-019`) in `docs/DECISIONS.md` without resolving them.
  - Updated `docs/PROGRESS.md` (including updated workspace path and submission timeline).
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** Candidate approved explicit business and technical decisions in Phase 2 (`D-003`–`D-018`).

### 2026-12-29 — Phase 2: Decisions, Scaffolding & Database Foundation

- **Scope requested:** Finalize approved decisions, scaffold Next.js + TS + Tailwind + ESLint + Prisma + Zod + Vitest, define PostgreSQL schema, create idempotent seed script, initialize local Git with incremental commits, run independent checks, and stop before DB connection.
- **AI contributions:**
  - Recorded `D-003`–`D-018` in `docs/DECISIONS.md`.
  - Checked npm versions and engine requirements; selected Next.js `15.5.31`, Prisma `6.19.3`, Zod `3.25.76`, Vitest `3.2.7`, and `tsx@4.23.18`.
  - Scaffolded Next.js into a temporary sibling directory (`C:\Users\shiva\Projects\papertrail-scaffold`), copied app files into workspace without `.git` or boilerplate `README.md`, and deleted the temp folder.
  - Wrote `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/prisma.ts`, `src/lib/config.ts`, `.env.example`, and `vitest.config.ts`; updated `package.json` scripts and `.gitignore`.
  - Diagnosed and fixed three real build issues:
    1. `tsc --noEmit` picked up `C:\Users\shiva\node_modules\@types` → added `"typeRoots": ["./node_modules/@types"]` to `tsconfig.json`.
    2. `next build` failed offline on `next/font/google` (`Geist`) and inferred parent lockfile `C:\Users\shiva\package-lock.json` → replaced Google Fonts with system font stacks in `src/app/layout.tsx` / `src/app/globals.css` and set `outputFileTracingRoot` in `next.config.ts`.
    3. `next build` crashed with `ERR_REQUIRE_ESM` from `tailwindcss@4.3.5` / `@tailwindcss/node@4.3.5` pulling ESM-only `magic-string@1.5.4` → pinned `tailwindcss` and `@tailwindcss/postcss` to `4.2.0` (which uses dual CJS/ESM `magic-string@^0.30.21`).
  - Verified `prisma validate` (temporary placeholder `DATABASE_URL` only), `prisma generate`, `npm run typecheck`, `npm run lint`, and `npm run build` all exited with code `0`.
  - Initialized local Git and created commits `da2a629`, `56d7f4c`, `1a39657`, and `c72a705`.
- **Candidate verification:** Candidate provisioned Neon PostgreSQL and configured local `.env`.
- **Corrections / adjustments:** `tailwindcss` downgraded from initial scaffolded `4.3.5` to `4.2.0` after `next build` caught `ERR_REQUIRE_ESM`.

### 2026-12-30 — Phase 2.6: Database Connection & Foundation Verification

- **Scope requested:** Verify `.env` presence without exposing values, validate Prisma connection, run `npm run setup`, verify all 12 seeded records and date integrity, confirm seed idempotency, verify `.env` is ignored by Git, audit dependencies (`npm audit` and `--omit=dev`), check for committed Prisma migrations, and update docs.
- **AI contributions:**
  - Verified `.env` exists with non-empty `DATABASE_URL` (PostgreSQL scheme) and `REFERENCE_DATE`, and confirmed `git check-ignore -v .env` matches `.gitignore:34`.
  - Ran `npx prisma validate` and `npm run setup` against Neon PostgreSQL (`prisma db push` synced in `4.86s`; seed inserted 12 records).
  - Reran `npm run db:seed` (`0 inserted, 12 already existed`).
  - Executed a scratch verification script via Prisma Client confirming 12 orders, 12 unique references, 1 delivered, 2 on hold, 0 `OrderHistory`, normalized `PT-1003` email, distinct `PT-1007`/`PT-1008` IDs, `PT-1009` `holdReason: null`, all `version: 0`, and zero field/date mismatches against `data/orders.json`.
  - Ran `npm audit` and `npm audit --omit=dev` (without modifying packages) and confirmed `prisma/migrations` does not exist.
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** _None._

### 2026-12-30 — Phase 3: Core Domain Logic & Automated Tests

- **Scope requested:** Implement pure domain modules (`dates`, `sla`, `transitions`, `types`), write unit and sample-order acceptance tests in `tests/`, verify under `UTC` and `Asia/Kolkata` without `DATABASE_URL`, run `typecheck`/`lint`/`build`, update docs, and commit locally.
- **AI contributions:**
  - Created `src/domain/types.ts`, `src/domain/dates.ts`, `src/domain/sla.ts`, and `src/domain/transitions.ts` (strict TypeScript, zero framework/Prisma/env dependencies).
  - Updated `vitest.config.ts` to include `tests/**/*.test.ts`.
  - Created `tests/dates.test.ts` (9), `tests/sla.test.ts` (10), `tests/transitions.test.ts` (13), and `tests/sample-orders.test.ts` (3).
  - Verified all 12 sample orders and aggregate counts against `2027-01-11` (`Total: 12`, `Open: 11`, `Late: 4`, `At risk: 4`, `On track: 3`, `Delivered: 1`, `On hold: 2`) with zero discrepancies.
  - Ran `npm test` (35/35 passed in both `TZ=UTC` and `TZ=Asia/Kolkata` with `DATABASE_URL` unset), `npm run typecheck`, `npm run lint`, and `npm run build` (all exit `0`).
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** During self-review of `tests/sample-orders.test.ts`, replaced a non-null assertion (`pt1009!`) with an explicit missing-order guard before running tests.

### 2026-12-30 — Phase 4: Transactional Backend Services & API Routes

- **Scope requested:** Implement Zod validation, response helpers, transactional `order.service.ts`, privacy-safe `tracking.service.ts`, four dynamic App Router API routes, mocked service/route tests, full checks, read-only live API smoke verification against Neon, docs, and local commits.
- **AI contributions:**
  - Created `src/lib/api-response.ts`, `src/lib/validation.ts`, `src/services/order.service.ts`, `src/services/tracking.service.ts`, and routes under `src/app/api/` (`orders`, `orders/[reference]`, `orders/[reference]/transition`, `track`).
  - Added `tests/order-service.test.ts` (12 mocked tests) and `tests/tracking.test.ts` (4 mocked tests).
  - Updated `next.config.ts` to alias client-side `process: false` after `next build` hit `EPERM` reading an unrelated parent `C:\Users\shiva\node_modules\process\index.js`.
  - Verified `npm test` (51/51 passed), `npm run typecheck`, `npm run lint`, `npm run build` (all exit `0`), and read-only live API responses against Neon without modifying any sample orders.
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** Fixed TypeScript narrowing for `statusLabel` in `src/services/tracking.service.ts` (`order.stage === "ON_HOLD"` instead of boolean `isOnHold`), and added webpack client `process: false` alias in `next.config.ts` to eliminate intermittent parent `node_modules/process` `EPERM` build errors.
