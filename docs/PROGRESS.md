# Progress

Current implementation status, pending tasks, and known issues.

## Current Phase

Phase 2 complete: approved business decisions documented, Next.js 15 + TypeScript + Tailwind CSS 4.2 + Prisma 6.19.3 + Zod + Vitest scaffolded, PostgreSQL schema defined, idempotent seed script created, local Git initialized with 3 commits, and static checks passing. **Stopped before DB push/seed pending local `.env` `DATABASE_URL` configuration.**

## Submission Timeline

- **Actual deadline (placement team):** Wednesday, 30 December 2026, at 1:00 PM IST
- **Submission account requirement:** Candidate's college email address

## Verified Environment

- **Date:** 2026-12-29
- **OS:** Windows (PowerShell 5.1)
- **Current workspace:** `c:\Users\shiva\Projects\papertrail`
- **Node.js:** `v22.12.0`
- **npm:** `11.7.0`
- **Git:** `2.47.1.windows.2` (initialized on branch `main`; no remote pushed)

## Completed Tasks

- [x] Finalized approved business and technical decisions (`D-003`–`D-018`) in `docs/DECISIONS.md`
- [x] Scaffolded Next.js `15.5.31` (App Router, TypeScript, Tailwind CSS `4.2.0`, ESLint, `src/`, `@/*` alias, npm) while preserving `AGENTS.md`, `docs/`, and `data/orders.json`
- [x] Installed `@prisma/client@6.19.3`, `zod@3.25.76`, `prisma@6.19.3`, `vitest@3.2.7`, and `tsx@4.23.18`
- [x] Defined PostgreSQL schema (`Order`, `OrderHistory`, `ServiceType`, `OrderStage`, `HistoryAction`, `@@index([orderId, createdAt])`) in `prisma/schema.prisma`
- [x] Created `src/lib/prisma.ts`, `src/lib/config.ts`, `prisma/seed.ts`, `.env.example`, and `vitest.config.ts`
- [x] Updated `.gitignore` to ignore `.env` and `.env.*` while keeping `.env.example` trackable
- [x] Verified `prisma validate` (with temporary placeholder `DATABASE_URL`), `prisma generate`, `npm run typecheck`, `npm run lint`, and `npm run build`
- [x] Initialized local Git and created commits `da2a629`, `56d7f4c`, and `1a39657`

## Pending Tasks

- [ ] Candidate: provision PostgreSQL database (e.g., Neon), copy `.env.example` to `.env`, and set `DATABASE_URL`
- [ ] Run `npm run setup` (`prisma generate && prisma db push && prisma db seed`) and verify rerun idempotency (second run inserts 0, skips 12)
- [ ] Phase 3: implement domain logic (working-day SLA, transitions, hold/resume, customer allowlist projection) + Vitest tests
- [ ] Phase 4: implement API routes and UI pages (ops list/filters, mutations + history, customer status lookup)
- [ ] Phase 5: finalize Part 2 ranking rules (`P-016b`) and implement daily top-10 actionable queue + blocked holds view
- [ ] Write final `README.md`, record 3–5 minute video, and submit via college email before **30 Dec 2026, 1:00 PM IST**

## Known Issues / Notes

- **Parent directory interference:** `C:\Users\shiva\node_modules` and `C:\Users\shiva\package-lock.json` exist above this workspace. Fixed in this repo with `typeRoots: ["./node_modules/@types"]` in `tsconfig.json` and `outputFileTracingRoot: path.resolve(__dirname)` in `next.config.ts`.
- **Tailwind CSS pin:** Pinned `tailwindcss` and `@tailwindcss/postcss` from `4.3.5` to `4.2.0` because `@tailwindcss/node@4.3.5` pulls ESM-only `magic-string@1.5.4`, which crashed `next build` with `ERR_REQUIRE_ESM`.
- **System fonts:** Replaced `next/font/google` (`Geist`) in `src/app/layout.tsx` with system font stacks so `next build` runs without network access.
- **Prisma 6 deprecation warning:** `package.json#prisma` (`seed`) triggers a Prisma 7 deprecation warning in CLI output, though it remains supported in Prisma `6.19.3`.
- **Node engine warning:** `eslint-visitor-keys@5.0.1` warns it prefers Node `^20.19.0 || ^22.13.0 || >=24` (installed: `v22.12.0`); lint and build currently pass.
- **Database not yet executed:** `prisma db push` and `prisma db seed` have **not** been run because `.env` / `DATABASE_URL` is not configured yet.
- **npm audit:** `npm install` reported 10 vulnerabilities (2 moderate, 6 high, 2 critical) across transitive dependencies; not auto-fixed with `--force` to avoid breaking version pins.
