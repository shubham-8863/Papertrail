# Progress

Current implementation status, pending tasks, and known issues.

## Current Phase

Phase 4 complete: transactional backend services, Zod validation, App Router API endpoints, 51 passing tests (35 domain + 16 mocked backend), clean production build, and verified read-only API smoke tests against Neon PostgreSQL. Ready for Phase 5 (frontend dashboards, customer status page, and Part 2 prioritization).

## Submission Timeline

- **Actual deadline (placement team):** Wednesday, 30 December 2026, at 1:00 PM IST
- **Submission account requirement:** Candidate's college email address

## Verified Environment

- **Date:** 2026-12-30
- **OS:** Windows (PowerShell 5.1)
- **Workspace:** `c:\Users\shiva\Projects\papertrail`
- **Node.js:** `v22.12.0` / **npm:** `11.7.0` / **Git:** `2.47.1.windows.2` (`main`, not pushed)
- **Database:** Provisioned Neon PostgreSQL (`neondb`), configured locally via `.env` (git-ignored)

## Completed Tasks

- [x] Phase 2 & 2.6: Approved decisions (`D-003`–`D-018`), Next.js `15.5.31` + TS + Tailwind `4.2.0` + Prisma `6.19.3` + Zod `3.25.76` + Vitest `3.2.7`, Neon schema push & 12-order idempotent seed verification
- [x] Phase 3: Pure domain layer (`src/domain/`) and 35/35 passing Vitest tests under `UTC` and `Asia/Kolkata`
- [x] Phase 4 helpers: `src/lib/api-response.ts`, `src/lib/validation.ts` (Zod `.strict()` schemas, normalization, explicit error envelope)
- [x] Phase 4 services: `src/services/order.service.ts` (atomic `$transaction` + conditional `updateMany` optimistic concurrency + DTOs) and `src/services/tracking.service.ts` (minimal `select` + privacy allowlist)
- [x] Phase 4 routes (`force-dynamic`, `Cache-Control: no-store`): `GET /api/orders`, `GET /api/orders/[reference]`, `POST /api/orders/[reference]/transition`, `POST /api/track`
- [x] Added mocked backend tests: `tests/order-service.test.ts` (12) and `tests/tracking.test.ts` (4)
- [x] Fixed client webpack build failure from stray parent `C:\Users\shiva\node_modules\process` via `resolve.alias.process = false` in `next.config.ts`
- [x] Verified `npm test` (51/51 passed), `npm run typecheck`, `npm run lint`, and `npm run build`
- [x] Verified read-only API endpoints live against Neon (`12/11/4/4/3/1/2`, AND filter `PT-1009`, `holdReasonMissing`, `PT-1003` normalized track, `PT-1004` hold privacy, identical 404 tracking errors)

## Pending Tasks

- [ ] Real PostgreSQL mutation/rollback integration test (pending isolated test DB or Neon branch; main 12-order DB was **not** mutated)
- [ ] Phase 5: Operations dashboard UI, order detail/history/actions UI, customer tracking page UI, and Part 2 daily top-10 actionable queue + blocked holds view
- [ ] Write final `README.md`, record 3–5 minute video, and submit via college email before **30 Dec 2026, 1:00 PM IST**

## Known Issues / Limitations

- **Mocked vs real DB tests:** Transaction rollback and concurrent-race tests in `tests/order-service.test.ts` use mocked Prisma doubles; real PostgreSQL rollback verification remains pending an isolated test database.
- **Demo-level access controls:** Reference + email tracking and unauthenticated operations routes satisfy assignment scope, not production-grade authentication.
- **In-memory risk filtering:** `listOrders` computes risk dynamically and filters in memory; acceptable for small datasets, documented trade-off for large scale.
- **No committed Prisma migrations yet:** Currently using `prisma db push`.
- **`npm audit` findings:** 10 total / 7 `--omit=dev`, all requiring major-version upgrades (deferred).
