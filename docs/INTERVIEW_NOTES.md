# Interview Notes

Concise explanations of implemented code and potential live modification scenarios. Keep updated as modules are built so the candidate can explain and modify the codebase confidently.

## Architecture Overview

- Next.js `15.5.31` App Router (`src/app/`), TypeScript, Tailwind CSS `4.2.0`, PostgreSQL (Neon) via Prisma `6.19.3`, Zod `3.25.76`, and Vitest `3.2.7`.
- **Pure domain layer (`src/domain/`):** Completely decoupled from Next.js, React, Prisma Client, DB connections, and environment variables. All inputs (including `referenceDate`) are passed explicitly so tests are fast and deterministic.
- API routes, transactional service layer, and UI are scheduled for Phase 4+.

## Key Files and Functions

- [`prisma/schema.prisma`](../prisma/schema.prisma): Relational model defining `Order`, `OrderHistory`, enums, and `@@index([orderId, createdAt])`.
- [`prisma/seed.ts`](../prisma/seed.ts): Zod-validated, idempotent (`createMany({ skipDuplicates: true })`) import of `data/orders.json` with email normalization and UTC date-only parsing.
- [`src/lib/prisma.ts`](../src/lib/prisma.ts): Global singleton pattern preventing multiple `PrismaClient` pools during Next.js dev hot reload.
- [`src/lib/config.ts`](../src/lib/config.ts): `DEFAULT_REFERENCE_DATE` (`2027-01-11`) and `getReferenceDate()` (centralized env override).
- [`src/domain/types.ts`](../src/domain/types.ts): String-literal union types (`ServiceType`, `OrderStage`, `NormalOrderStage`, `HoldableOrderStage`, `HistoryAction`, `RiskStatus`, `DomainOrderState`) structurally compatible with Prisma enums without importing `@prisma/client`.
- [`src/domain/dates.ts`](../src/domain/dates.ts): `parseDateOnly`, `formatDateOnly`, `isValidDateOnly`, `normalizeDateOnly`, `isWorkingDay`, `addWorkingDays` — all UTC-safe, rejecting invalid calendar dates (`2027-02-29`) and never mutating input `Date` objects.
- [`src/domain/sla.ts`](../src/domain/sla.ts): `SERVICE_TARGET_WORKING_DAYS` (`POLICE_CERT: 10`, `APOSTILLE: 7`, `FINGERPRINT: 3`), `AT_RISK_WINDOW_WORKING_DAYS` (`2`), `calculateDueDate`, `classifyOrderRisk`, `evaluateOrderSla`.
- [`src/domain/transitions.ts`](../src/domain/transitions.ts): `NORMAL_STAGE_SEQUENCE`, `isHoldableStage`, `getNextStage`, `getAvailableActions`, `applyOrderTransition` — returns a discriminated `TransitionResult` (`ok: true` with `{ orderPatch, historyEntry }` or `ok: false` with `{ code, message }`).

## Data Model and Business Rules

- **No derived columns in DB:** Due dates, risk statuses, and priority scores are computed dynamically using `referenceDate`.
- **Edge cases enforced:**
  - Day 1 is the first working day strictly after `receivedOn` (so Sat `2027-01-02` starts counting Mon `2027-01-04`). `count === 0` returns the same calendar date.
  - Mutually exclusive risks: `DELIVERED` → `LATE` (`dueDate < today`) → `AT_RISK` (`dueDate <= addWorkingDays(today, 2)`) → `ON_TRACK`.
  - `ON_HOLD` does **not** pause SLA (`PT-1009` is `LATE`); `neededBy` does **not** affect SLA (`PT-1011` is `ON_TRACK`).
  - Legacy `PT-1009` (`holdReason: null`) can still be released back to `DOCS_CHECKED`, while all new holds require trimmed non-empty reasons and all mutations require trimmed non-empty actor names.
  - `DELIVERED` is strictly terminal; no skipping, reversing, re-holding, or advancing directly from `ON_HOLD`.

## How Domain Integrates with Future Service Layer (Phase 4)

1. API route parses/validates JSON payload with Zod and reads `getReferenceDate()` from `src/lib/config.ts`.
2. Service loads the `Order` row from Prisma (including current `version`).
3. Service calls `applyOrderTransition(order, request, referenceDate)`.
   - On `ok: false`, map `code` to HTTP 400/409/422 without touching the DB.
   - On `ok: true`, open `prisma.$transaction`, execute `order.updateMany({ where: { id, version }, data: { ...orderPatch, stageSince: parseDateOnly(orderPatch.stageSince), version: { increment: 1 } } })`, throw conflict (`409`) if `count !== 1`, and insert `orderHistory.create({ data: { orderId, ...historyEntry } })` (DB fills actual wall-clock `createdAt`).

## API Endpoints and Validation

All routes export `dynamic = "force-dynamic"` and return `Cache-Control: no-store` via [`src/lib/api-response.ts`](../src/lib/api-response.ts).

- `GET /api/orders?stage=&risk=` — Validates query params with `ordersQuerySchema`; computes dynamic SLA fields and `overallCounts` before filtering with AND semantics (`filteredCount` reported separately); deterministic sort: risk severity → `dueDate` → `reference`.
- `GET /api/orders/[reference]` — Normalizes reference (`trim().toUpperCase()`), returns detail DTO + `history` ordered `createdAt DESC, id DESC`, flags `holdReasonMissing` for legacy `PT-1009`, returns `404` if missing.
- `POST /api/orders/[reference]/transition` — Strict Zod schema (`expectedVersion` int ≥ 0, `action`, `actorName`, optional `reason`/`targetStage`; rejects unexpected fields like `customerName` or `version`). Uses `applyOrderTransition`, pre-check + in-transaction conditional `updateMany({ where: { id, version } })` + `version: { increment: 1 }`, inserts one `OrderHistory` row in the same `$transaction`, and maps errors to `400` / `404` / `409` / `422` / `500`.
- `POST /api/track` — POST keeps email out of URLs. Normalizes reference + email, uses a minimal DB `select`, returns identical generic `404` on any mismatch, and returns an explicit 7-key allowlist (never exposing `email`, `id`, `customerName`, `holdReason`, `actorName`, `history`, `version`, or `riskStatus`).

**Privacy & scalability trade-offs:**
- Reference + email lookup and unauthenticated operations endpoints are demo-level controls, not production auth.
- In-memory risk filtering is clean and fast for small datasets because risk depends on the dynamic reference date; for large tables, date-range SQL filters per service target would reduce rows fetched.
- `RELEASE_HOLD` records `reason: null` per `src/domain/transitions.ts`; the original `HOLD` audit entry keeps the reason permanently.

## Testing Strategy

- Vitest (`vitest.config.ts`) runs 6 test files (51 tests total) without `DATABASE_URL`:
  - Domain tests (35): `dates.test.ts` (9), `sla.test.ts` (10), `transitions.test.ts` (13), `sample-orders.test.ts` (3).
  - Mocked backend tests (16): `order-service.test.ts` (12), `tracking.test.ts` (4) — verify route/service validation, error mapping, optimistic conflict handling, privacy allowlist, and atomic `$transaction` wiring using mocked Prisma doubles (**not** real PostgreSQL rollback proof).
- Read-only live API smoke test confirmed all GET/POST read paths against Neon PostgreSQL without modifying seeded orders.

## Likely Live Modification Scenarios

- Adding a public holiday exclusion list inside `isWorkingDay` / `addWorkingDays` in `src/domain/dates.ts`.
- Changing a service target (e.g., `APOSTILLE: 7` → `5`) in `SERVICE_TARGET_WORKING_DAYS` (`src/domain/sla.ts`).
- Changing the `AT_RISK` window (`2` → `3` working days) in `AT_RISK_WINDOW_WORKING_DAYS`.
- Adding a new stage to `NORMAL_STAGE_SEQUENCE` or pausing SLA during holds.
- Adding a `CANCELLED` stage or allowing supervisors to edit a hold reason.

## Concepts to Review (Next.js / TypeScript / Prisma / PostgreSQL)

1. Discriminated unions (`TransitionResult`, `TransitionRequest`) vs throwing exceptions for expected business-rule rejections.
2. Why `src/domain/` avoids importing `@prisma/client` and `process.env`.
3. Why `parseDateOnly` round-trips `formatDateOnly(parsed) === value` (catches JS Date rollover like `2027-02-29` → `2027-03-01`).
4. Why `addWorkingDays(today, 2)` naturally handles weekend-crossing `AT_RISK` windows (Friday + 2 wd = Tuesday).
5. How `applyOrderTransition` hands `{ orderPatch, historyEntry }` to a transactional service with optimistic concurrency (`version`).
