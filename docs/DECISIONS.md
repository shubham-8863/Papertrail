# Decisions

Approved business and technical decisions with reasoning. Never silently resolve ambiguous requirements — record them here once approved.

## Decision Log

| ID | Date | Topic | Decision | Reasoning | Status |
| --- | --- | --- | --- | --- | --- |
| D-001 | 2026-12-29 | Tech stack | Next.js (App Router), TypeScript, React, Tailwind CSS, PostgreSQL (Neon), Prisma ORM, Zod, Vitest, Vercel, Git/GitHub | Approved in project initialization brief; balances maintainability, server-side validation, and 10-hour budget. | Approved |
| D-002 | 2026-12-29 | Documentation structure | Maintain `AGENTS.md` and five files under `docs/` (`REQUIREMENTS.md`, `DECISIONS.md`, `PROGRESS.md`, `AI_LOG.md`, `INTERVIEW_NOTES.md`); write `README.md` near completion | Preserves factual context across sessions and keeps scope controlled. | Approved |

## Business Decisions

| ID | Date | Topic | Decision | Resolves | Status |
| --- | --- | --- | --- | --- | --- |
| D-003 | 2026-12-29 | Working days & calendar math | Working days are Mon–Fri; ignore public holidays. Day 1 is the first working day strictly after `receivedOn` (so Sat `2027-01-02` for `PT-1006` starts counting Mon `2027-01-04`). Use UTC-safe date-only arithmetic. | P-004, P-005 | Approved |
| D-004 | 2026-12-29 | Simulated reference date | Centralize reference date `2027-01-11` in one config module, optionally overridable via environment variable. | BR-06 | Approved |
| D-005 | 2026-12-29 | Holds & SLA | SLA clock continues during `ON_HOLD`; on-hold orders can be flagged `Late` or `At risk`. | P-006, P-007 | Approved |
| D-006 | 2026-12-29 | Risk classifications | `Late`: undelivered order with due date strictly before reference date. `At risk`: undelivered order that is not late and due today or by the 2nd subsequent working day, inclusive. `DELIVERED` orders are excluded from active `Late`/`At risk` flags. | P-009 | Approved |
| D-007 | 2026-12-29 | `neededBy` semantics | `neededBy` is independent of service SLA and affects prioritization only (not `Late`/`At risk`). | P-008 | Approved |
| D-008 | 2026-12-29 | Sample data preservation | Preserve all 12 records and unique references, keep `PT-1007` and `PT-1008` as separate orders, and leave `data/orders.json` unchanged. | P-002 | Approved |
| D-009 | 2026-12-29 | Email & reference normalization | Normalize email with `trim().toLowerCase()` on seed import and customer lookup (`PT-1003` becomes `mei.tanaka@example.com` in DB). Normalize `reference` with `trim().toUpperCase()` on customer lookup. | P-001, P-012 | Approved |
| D-010 | 2026-12-29 | Legacy missing hold reason | Preserve `null` `holdReason` for `PT-1009`; display an explicit missing-reason indicator to operators rather than fabricating a reason. All newly created holds require a trimmed, non-empty reason. | P-003, P-010 | Approved |
| D-011 | 2026-12-29 | State transition rules | Advance strictly one stage forward. Reject skipping, backward moves, re-holding an already `ON_HOLD` order, releasing a non-held order, advancing directly from `ON_HOLD`, and modifying `DELIVERED` orders. `heldFrom` must be a valid non-delivered active stage when `ON_HOLD` and `null` otherwise. Releasing restores `heldFrom` and clears `heldFrom` and `holdReason`. | P-010, P-019 | Approved |
| D-012 | 2026-12-29 | Audit events, actors & timestamps | Every mutation requires a trimmed, non-empty `actorName`. Record actual wall-clock timestamps (`createdAt`) for audit events, separate from the simulated business date used for `stageSince` (including re-entry on hold release). Do not fabricate history for seeded orders. | P-011, P-014 | Approved |
| D-013 | 2026-12-29 | Customer lookup & privacy | Require both normalized `reference` and `email`. Return generic not-found on mismatch without revealing which field failed. Return an explicit allowlist only (reference, service, friendly stage, progress, estimated target date). Never expose internal hold reasons, operator names, audit history, other customers' details, internal IDs, or priority scores. | P-012, P-013 | Approved |
| D-014 | 2026-12-29 | Operations list filters | Stage and risk filters are independently selectable and combine with AND semantics. | P-015 | Approved |
| D-015 | 2026-12-29 | Part 2 direction | Deterministic top-10 actionable work queue factoring SLA urgency, customer deadlines (`neededBy`), and stage waiting time (`stageSince`). Held orders shown separately as blocked orders requiring attention. Exact ranking formula to be approved later. | P-016 | Approved (direction) |

## Technical Decisions

| ID | Date | Topic | Decision | Reasoning | Status |
| --- | --- | --- | --- | --- | --- |
| D-016 | 2026-12-29 | Atomic mutations & concurrency | Execute every order mutation and its `OrderHistory` insertion in a single database transaction. Use an integer `version` column on `Order` for optimistic concurrency control; reject stale updates with a conflict response. | Prevents lost updates and inconsistent audit history. | Approved |
| D-017 | 2026-12-29 | No derived columns in DB | Do not store derived due dates, risk flags, or priority scores in PostgreSQL; compute them in domain logic from source fields and reference date. | Keeps reference date easily changeable and avoids stale cached status. | Approved |
| D-018 | 2026-12-29 | Setup workflow & DB prerequisites | Intended workflow: `npm ci`, `npm run setup`, `npm run dev`. Document PostgreSQL provisioning and `.env` (`DATABASE_URL`) explicitly as prerequisites rather than claiming zero-config DB startup. | Keeps `D-001` (PostgreSQL) honest and reproducible. | Approved |

## Pending Approval

| ID | Topic | Issue / Question | Status |
| --- | --- | --- | --- |
| P-016b | Part 2 exact ranking formula | Exact weights/tie-breakers for the top-10 actionable queue (direction approved in `D-015`). | Pending (later phase) |
| P-018 | Candidate's "new tool" declaration | Confirm which tool(s) to highlight in final `README.md` (e.g., Prisma ORM, PostgreSQL, Next.js App Router, or TypeScript) so documentation stays factual. | Pending (before README) |
