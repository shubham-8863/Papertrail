# Progress

Current implementation status, pending tasks, and known issues.

## Current Phase

Phase 2.6 complete: Neon PostgreSQL connection verified, schema pushed, all 12 sample orders seeded and verified, seed idempotency confirmed, `.env` Git-ignore verified, and `npm audit` reviewed. Ready for Phase 3 (domain logic + Vitest tests).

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
- [x] Defined PostgreSQL schema (`Order`, `OrderHistory`, enums, `@@index([orderId, createdAt])`) and idempotent seed script
- [x] Verified `prisma validate`, `prisma generate`, `npm run typecheck`, `npm run lint`, and `npm run build`
- [x] Verified local `.env` exists with `DATABASE_URL` (valid PostgreSQL scheme) and `REFERENCE_DATE`; confirmed `.env` is ignored by `.gitignore:34`
- [x] Ran `npm run setup` against Neon PostgreSQL (`prisma db push` synced schema in `4.86s`; seed inserted `12`, skipped `0`)
- [x] Queried Neon DB and verified: 12 orders, 12 unique references, 1 delivered, 2 on hold, 0 `OrderHistory`, `PT-1003` email normalized to `mei.tanaka@example.com`, `PT-1007`/`PT-1008` distinct IDs, `PT-1009` `holdReason: null` (`heldFrom: DOCS_CHECKED`), all `version: 0`, zero field/date mismatches vs `data/orders.json`
- [x] Reran `npm run db:seed`: `0 inserted, 12 already existed` (idempotent, non-destructive)
- [x] Ran `npm audit` (10 total: 2 moderate, 6 high, 2 critical) and `npm audit --omit=dev` (7 prod: 1 moderate, 6 high, 0 critical); no automatic upgrades performed
- [x] Confirmed `prisma/migrations` does not exist yet (currently using `prisma db push`)

## Pending Tasks

- [ ] Decide whether to keep `prisma db push` for the take-home deadline or create an initial committed migration (`prisma migrate diff` / baseline) — **not changed yet**
- [ ] Phase 3: implement domain logic (working-day SLA, transitions, hold/resume, customer allowlist projection) + Vitest tests
- [ ] Phase 4: implement API routes and UI pages (ops list/filters, mutations + history, customer status lookup)
- [ ] Phase 5: finalize Part 2 ranking rules (`P-016b`) and implement daily top-10 actionable queue + blocked holds view
- [ ] Write final `README.md`, record 3–5 minute video, and submit via college email before **30 Dec 2026, 1:00 PM IST**

## Known Issues / Risks

- **No committed Prisma migrations (`prisma/migrations` absent):** `prisma db push` syncs schema directly without versioned SQL migration history; migration files would be stronger for reproducibility/team rollouts.
- **npm audit findings (all require major version upgrades):**
  - Full tree (`10`): `vitest`/`tinypool` (2 critical, dev-only), `@vitest/mocker` (moderate, dev-only), `prisma`/`@prisma/config`/`deepmerge-ts`/`effect` (high), `zod` (high, oversized constrained collections), `next`/`postcss` (moderate/high).
  - `--omit=dev` (`7`): `next` (moderate), `postcss` (high), `zod` (high), `prisma`/`@prisma/config`/`deepmerge-ts`/`effect` (high). No packages force-upgraded.
- **Non-blocking warnings:** Prisma CLI reports `package.json#prisma` deprecation (for Prisma 7) and available major update; `eslint-visitor-keys@5.0.1` prefers Node `^22.13.0` (`v22.12.0` installed).
