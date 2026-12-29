# Progress

Current implementation status, pending tasks, and known issues.

## Current Phase

Phase 3 complete: pure domain layer (`dates`, `sla`, `transitions`, `types`) and 35 Vitest unit/acceptance tests implemented and passing under both `UTC` and `Asia/Kolkata` without `DATABASE_URL` or network access. Ready for Phase 4 (backend service layer, API routes, and UI).

## Submission Timeline

- **Actual deadline (placement team):** Wednesday, 30 December 2026, at 1:00 PM IST
- **Submission account requirement:** Candidate's college email address

## Verified Environment

- **Date:** 2026-12-30
- **OS:** Windows (PowerShell 5.1)
- **Current workspace:** `c:\Users\shiva\Projects\papertrail`
- **Node.js:** `v22.12.0` / **npm:** `11.7.0` / **Git:** `2.47.1.windows.2` (`main`, not pushed)
- **Database:** Provisioned Neon PostgreSQL (`neondb`), configured locally via `.env` (git-ignored)

## Completed Tasks

- [x] Finalized approved business/technical decisions (`D-003`–`D-018`) in `docs/DECISIONS.md`
- [x] Scaffolded Next.js `15.5.31` + TS + Tailwind `4.2.0` + Prisma `6.19.3` + Zod `3.25.76` + Vitest `3.2.7` + `tsx@4.23.18`
- [x] Defined PostgreSQL schema (`Order`, `OrderHistory`) and verified Neon connection, schema push, 12 seeded orders, seed idempotency, and `.env` git-ignore (Phase 2.6)
- [x] Implemented pure domain modules: `src/domain/types.ts`, `src/domain/dates.ts`, `src/domain/sla.ts`, `src/domain/transitions.ts` (zero Next.js, React, Prisma, or env dependencies)
- [x] Updated `vitest.config.ts` to include `tests/**/*.test.ts`
- [x] Wrote Vitest suites: `tests/dates.test.ts` (9), `tests/sla.test.ts` (10), `tests/transitions.test.ts` (13), `tests/sample-orders.test.ts` (3)
- [x] Verified `npm test` (35/35 passed in both `TZ=UTC` and `TZ=Asia/Kolkata` with `DATABASE_URL` unset), `npm run typecheck`, `npm run lint`, and `npm run build`

## Pending Tasks

- [ ] Phase 4: service layer (Prisma transactions + optimistic concurrency `version` check), API routes (Zod validation + HTTP mapping), operations list/filters, order actions/history UI, and customer status lookup
- [ ] Phase 5: finalize Part 2 ranking rules (`P-016b`) and implement daily top-10 actionable queue + blocked holds view
- [ ] Optional: decide whether to keep `prisma db push` or add a committed initial Prisma migration
- [ ] Write final `README.md`, record 3–5 minute video, and submit via college email before **30 Dec 2026, 1:00 PM IST**

## Known Issues / Limitations

- **Pure domain scope:** Database transactions, optimistic concurrency (`version`), wall-clock audit timestamps, API validation, and HTTP error mapping are intentionally deferred to Phase 4's service layer.
- **Public holidays ignored:** Per assignment brief, working days are strictly Mon–Fri.
- **No committed Prisma migrations yet:** Currently using `prisma db push`.
- **`npm audit` findings:** 10 total / 7 `--omit=dev`, all requiring major-version upgrades (deferred to avoid breaking pins before deadline).
