# Interview Notes

Concise explanations of implemented code and potential live modification scenarios. Keep updated as modules are built so the candidate can explain and modify the codebase confidently.

## Architecture Overview

- Next.js `15.5.31` App Router (`src/app/`) with TypeScript, Tailwind CSS `4.2.0`, PostgreSQL via Prisma `6.19.3`, Zod `3.25.76` validation, and Vitest `3.2.7`.
- Business rules, API routes, and UI are not yet built (scheduled for Phase 3+).

## Key Files and Functions

- [`prisma/schema.prisma`](../prisma/schema.prisma): Relational model defining `Order`, `OrderHistory`, enums (`ServiceType`, `OrderStage`, `HistoryAction`), and `@@index([orderId, createdAt])`.
- [`prisma/seed.ts`](../prisma/seed.ts): Validates `data/orders.json` with Zod, normalizes emails, converts `YYYY-MM-DD` strings to UTC midnight `Date` values, preserves `PT-1007`/`PT-1008` and `PT-1009`'s `null` `holdReason`, and uses `createMany({ skipDuplicates: true })` so reruns never overwrite operational changes or create fake history.
- [`src/lib/prisma.ts`](../src/lib/prisma.ts): Global singleton pattern preventing multiple `PrismaClient` connection pools during Next.js dev hot reload.
- [`src/lib/config.ts`](../src/lib/config.ts): `DEFAULT_REFERENCE_DATE` (`2027-01-11`) and `getReferenceDate()` reading/validating optional `REFERENCE_DATE` env var in one place.

## Data Model and Business Rules

- **No derived columns in DB:** Due dates, `Late`, `At risk`, and Part 2 priority scores are computed dynamically so changing `REFERENCE_DATE` immediately updates every view without migrations or stale data.
- **Date-only columns (`@db.Date`):** `receivedOn`, `stageSince`, and `neededBy` are stored as PostgreSQL `DATE` (not timestamps) and parsed strictly as UTC midnight to prevent off-by-one timezone shifts between IST/UTC/local machines.
- **Optimistic concurrency (`Order.version`):** Integer counter incremented on every mutation; conditional updates (`where: { id, version }`) prevent two operators from overwriting each other's changes.
- **Audit trail (`OrderHistory`):** `onDelete: Restrict` protects history from accidental cascading deletion; `createdAt` records actual wall-clock time while `Order.stageSince` uses the configured simulated date.
- **Email normalization:** `PT-1003` (`"Mei.Tanaka@Example.com "`) is normalized with `trim().toLowerCase()` during seeding and lookup while leaving `data/orders.json` untouched.

## API Endpoints and Validation

_To be populated in Phase 4._

## Testing Strategy

- Vitest configured in [`vitest.config.ts`](../vitest.config.ts) with `@/*` path alias matching `tsconfig.json`. Tests will be added in Phase 3 for domain rules.

## Likely Live Modification Scenarios

- Changing the simulated reference date via `REFERENCE_DATE` or `DEFAULT_REFERENCE_DATE` in `src/lib/config.ts`.
- Adding a new `ServiceType` enum value in `prisma/schema.prisma`, updating `prisma db push`, and extending the seed/SLA target mapping.
- Switching `prisma/seed.ts` from `skipDuplicates` to selective update if asked to re-sync a non-operational field.

## Concepts to Review (Next.js / TypeScript / Prisma / PostgreSQL)

1. Why Prisma uses a `globalThis` singleton in Next.js dev mode (`src/lib/prisma.ts`).
2. Why `@db.Date` + UTC midnight parsing avoids timezone bugs for `YYYY-MM-DD` dates.
3. Why `createMany({ skipDuplicates: true })` makes seeding idempotent and non-destructive.
4. Why `Order` and `OrderHistory` are separate tables with an index on `(orderId, createdAt)` and `onDelete: Restrict`.
5. Why we pinned `prisma@6.19.3` (avoids Prisma 7 config/driver-adapter complexity) and `tailwindcss@4.2.0` (avoids ESM-only `magic-string@1.x` build error in Next 15 webpack).
