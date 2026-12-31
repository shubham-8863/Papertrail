# AI Usage and Development Log — PaperTrail

## Development Approach

I approached PaperTrail as a structured engineering assignment rather than a one-shot AI code-generation exercise. My objective was to build a functional, reliable and maintainable application that addressed the actual business requirements.

I used AI coding tools to accelerate implementation, explore technical alternatives, troubleshoot issues and generate automated tests. Throughout development, I retained responsibility for defining the scope, approving decisions, establishing implementation priorities and setting verification criteria.

I divided the assignment into incremental phases, with each phase having a specific objective and defined implementation boundaries. I maintained separate documentation for requirements, decisions, progress and AI contributions to keep the development process organized and traceable.

My approach was to use AI as an engineering tool while retaining ownership of the development process and its outcomes.

---

## 2026-12-29 — Phase 1: Project Initialization and Planning

### My objective

Before writing application code, I wanted to establish a structured development workflow that would keep the implementation aligned with the assignment requirements and prevent unnecessary complexity.

### My approach and decisions

- I divided the assignment into incremental development phases instead of attempting to generate the entire application at once.
- I established separate documentation for requirements, technical decisions, progress and technical understanding.
- I restricted the initial task to environment inspection and documentation, without allowing premature implementation.
- I decided to maintain explicit implementation boundaries and verification checkpoints throughout development.

### How I used AI

I used AI to inspect the workspace, verify the development environment and establish the initial documentation structure.

The environment inspection confirmed:

- Node.js: `v22.12.0`
- npm: `11.7.0`
- Git: `2.47.1.windows.2`

With AI assistance, I established the following documentation:

- `AGENTS.md`
- `docs/REQUIREMENTS.md`
- `docs/DECISIONS.md`
- `docs/PROGRESS.md`
- `docs/AI_LOG.md`
- `docs/INTERVIEW_NOTES.md`

### Review and corrections

The environment inspection identified a potential risk associated with developing inside a OneDrive-synchronized directory.

I addressed this by relocating the project to a dedicated local development directory before proceeding with implementation.

### Outcome

I established a structured development environment with clear documentation and implementation boundaries before starting application development.

---

## 2026-12-29 — Phase 1.5: Requirements Analysis and Sample Data

### My objective

I wanted to understand the business requirements, identify ambiguities and establish expected application behaviour before committing to an implementation.

### My approach and decisions

- I prioritized requirements analysis over immediate code generation.
- I required the original sample dataset to be preserved without silently correcting inconsistencies.
- I established requirement traceability to reduce the risk of overlooking assignment requirements.
- I instructed AI to identify ambiguous business rules without independently resolving them.
- I retained responsibility for approving the decisions that would determine application behaviour.

### How I used AI

I used AI to structure the assignment brief into functional requirements, business rules, non-functional requirements, Part 2 requirements and submission requirements.

The resulting traceability checklist covered:

- `FR-01`–`FR-12`
- `BR-01`–`BR-08`
- `P2-01`–`P2-02`
- `NFR-01`–`NFR-03`
- `SUB-01`–`SUB-11`

I also used AI to prepare `data/orders.json` containing the 12 supplied records and identify relevant edge cases, including:

- Inconsistent email casing and trailing whitespace in `PT-1003`.
- Similar order details with distinct references in `PT-1007` and `PT-1008`.
- A missing hold reason in `PT-1009`.
- A Saturday received date in `PT-1006`.

AI assisted in documenting 19 pending decisions (`P-001`–`P-019`) for resolution before implementation.

### Review and verification

I required automated dataset verification covering JSON integrity, record count, unique references, object structure and working-day calculations.

The verification confirmed 12 records and 12 unique order references. Potential inconsistencies were documented rather than silently modified.

I subsequently approved the explicit business and technical decisions recorded during Phase 2.

### Outcome

I established a traceable requirements baseline and identified important edge cases before implementing the application's business logic.

---

## 2026-12-29 — Phase 2: Architecture, Scaffolding and Database Foundation

### My objective

I wanted to establish a maintainable technical foundation that would support the assignment requirements without introducing unnecessary architectural complexity.

### My approach and decisions

- I approved the documented business and technical decisions (`D-003`–`D-018`) before proceeding with implementation.
- I proceeded with Next.js, TypeScript, PostgreSQL, Prisma, Zod, Tailwind CSS and Vitest.
- I directed the implementation toward separation between business logic, database operations, API routes and presentation.
- I required an idempotent database seed mechanism to support reproducible setup.
- I established type-checking, linting and production-build verification as acceptance criteria.
- I required incremental Git commits to maintain development history.
- I deliberately separated application scaffolding from external database integration.

### How I used AI

I used AI to assist with dependency compatibility analysis, project scaffolding, database schema implementation and environment configuration.

The implementation included:

- `prisma/schema.prisma`
- `prisma/seed.ts`
- `src/lib/prisma.ts`
- `src/lib/config.ts`
- `.env.example`
- `vitest.config.ts`

AI also assisted with package scripts, Git exclusions, TypeScript configuration and troubleshooting environment-specific build issues.

### Issues and resolutions

During foundation verification, three technical issues were identified.

**TypeScript dependency resolution**

TypeScript was resolving unrelated type definitions from a parent directory. With AI assistance, the configuration was adjusted to restrict type resolution to the project's local dependencies.

**External font dependency and workspace inference**

The production build encountered an offline Google Fonts dependency and incorrect parent-workspace inference. I proceeded with system fonts and an explicitly configured output tracing root to remove these unnecessary environment dependencies.

**Tailwind dependency compatibility**

The initially scaffolded Tailwind version introduced an ESM compatibility issue involving `magic-string`. AI assisted in diagnosing the dependency conflict and resolving it by pinning Tailwind CSS and its PostCSS integration to version `4.2.0`.

### Review and verification

I required the foundation to pass the following checks before proceeding:

- `prisma validate`
- `prisma generate`
- `npm run typecheck`
- `npm run lint`
- `npm run build`

All checks completed successfully through AI-assisted execution.

The implementation was preserved through incremental Git commits: `da2a629`, `56d7f4c`, `1a39657` and `c72a705`.

I then provisioned the Neon PostgreSQL database and configured the local environment for database integration.

### Outcome

I established a validated application foundation with documented decisions, reproducible configuration and incremental version control.

---

## 2026-12-30 — Phase 2.6: Database Integration and Foundation Verification

### My objective

Before implementing business logic, I wanted to confirm that database connectivity, sample-data integrity and initialization behaviour were reliable.

### My approach and decisions

- I provisioned the Neon PostgreSQL database and configured the application environment.
- I required environment verification without exposing database credentials.
- I established seed idempotency as an acceptance criterion to prevent duplicate records during repeated setup.
- I required persisted database records to be checked against the supplied sample dataset.
- I directed dependency auditing without automatically applying package changes that could introduce compatibility issues.

### How I used AI

I used AI to assist with:

- Prisma configuration validation.
- Database schema synchronization.
- Initial seed execution.
- Repeated seed execution to verify idempotency.
- Database record verification.
- Environment-variable and Git-exclusion checks.
- Dependency auditing.

### Review and verification

The automated database verification confirmed:

- 12 persisted orders.
- 12 unique order references.
- One delivered order.
- Two orders on hold.
- No initial order-history records.
- Correct email normalization for `PT-1003`.
- Distinct database identities for `PT-1007` and `PT-1008`.
- Preservation of the missing hold reason for `PT-1009`.
- Initial version value of `0` for all orders.
- Zero unexpected field or date discrepancies against the supplied dataset.

The second seed execution inserted zero additional records, confirming idempotent behaviour.

I also required confirmation that `.env` was excluded from Git tracking and that dependency audits were performed without exposing credentials or automatically modifying packages.

Database initialization used `prisma db push`. A committed migration history had not been established at this stage.

### Outcome

I established database connectivity, reproducible initialization and sample-data integrity before introducing transactional operations and application-level business logic.

---

## 2026-12-30 — Phase 3: Core Business Logic and Automated Testing

### My objective

I wanted to implement the core business rules independently of the database, API framework and presentation layer so that critical application behaviour could be tested in isolation.

### My approach and decisions

- I established separation between domain logic and infrastructure as an implementation requirement.
- I required the implementation to follow the previously approved business decisions.
- I prioritized working-day calculations, SLA classification and valid order-stage transitions before developing API functionality.
- I required timezone-independent behaviour because incorrect date calculations could directly affect operational deadlines.
- I used the supplied sample dataset as an acceptance-testing baseline.
- I required domain tests to execute without an active database connection.

### How I used AI

I used AI to assist with implementing the following domain modules:

- `src/domain/types.ts`
- `src/domain/dates.ts`
- `src/domain/sla.ts`
- `src/domain/transitions.ts`

I directed test coverage toward the application's critical business rules, including:

- Working-day calculations and date boundaries.
- SLA classifications and deadline conditions.
- Valid and invalid order-stage transitions.
- Hold and release behaviour.
- Sample-order classifications and aggregate dashboard counts.

AI assisted in generating the following automated test suites:

- `tests/dates.test.ts` — 9 tests.
- `tests/sla.test.ts` — 10 tests.
- `tests/transitions.test.ts` — 13 tests.
- `tests/sample-orders.test.ts` — 3 tests.

### Review and verification

I required the automated tests to run under both `UTC` and `Asia/Kolkata`, with `DATABASE_URL` unset, to verify that the domain layer did not depend on database connectivity or the local timezone.

All 35 tests passed in both environments.

For the reference date of `2027-01-11`, the sample dataset produced the following classifications:

| Classification | Count |
|---|---:|
| Total orders | 12 |
| Open orders | 11 |
| Late | 4 |
| At risk | 4 |
| On track | 3 |
| Delivered | 1 |
| On hold | 2 |

The on-hold count represents a separate operational classification rather than an additional mutually exclusive SLA category.

Type-checking, linting and production-build verification also completed successfully.

### Issues and resolutions

During AI-assisted review, a non-null assertion in the sample-order acceptance tests was replaced with an explicit missing-order guard to improve test failure clarity.

### Outcome

I established a tested, framework-independent business-logic layer before connecting the domain behaviour to database operations and API endpoints.

---

## 2026-12-30 — Phase 4: Transactional Backend Services and API Implementation

### My objective

I wanted to connect the validated business logic to persistent database operations and API endpoints while maintaining data consistency, business-rule enforcement and customer privacy.

### My approach and decisions

- I required a separate service layer to prevent business logic from becoming tightly coupled to API routes.
- I prioritized server-side validation rather than relying exclusively on frontend restrictions.
- I required order updates and history creation to be handled transactionally.
- I established concurrency protection as an important requirement for order-stage modifications.
- I required customer-facing tracking responses to expose only appropriate information.
- I restricted live API smoke testing to read-only operations to preserve the supplied sample dataset.
- I established automated service and API verification as acceptance criteria before progressing further.

### How I used AI

I used AI to assist with implementing the validation, response-handling and service modules:

- `src/lib/api-response.ts`
- `src/lib/validation.ts`
- `src/services/order.service.ts`
- `src/services/tracking.service.ts`

The implementation included the following API routes:

- `/api/orders`
- `/api/orders/[reference]`
- `/api/orders/[reference]/transition`
- `/api/track`

I directed the backend implementation toward:

- Zod-based request validation.
- Consistent API response structures.
- Server-side enforcement of valid stage transitions.
- Transactional order and history updates.
- Version-based concurrency protection.
- Restricted customer-facing tracking responses.

I also used AI to generate mocked service and tracking tests covering successful operations, invalid requests, transition restrictions and tracking behaviour.

### Review and verification

The automated test suite was expanded from 35 to 51 tests:

- `tests/order-service.test.ts` — 12 additional tests.
- `tests/tracking.test.ts` — 4 additional tests.

All 51 tests passed.

The following verification checks also completed successfully:

- `npm run typecheck`
- `npm run lint`
- `npm run build`

I required read-only API smoke tests against the Neon database to verify application connectivity and response behaviour without modifying the original sample orders.

### Issues and resolutions

**TypeScript narrowing**

A type-narrowing issue in the customer tracking service was identified and corrected with AI assistance by using an explicit order-stage comparison rather than relying on an intermediate boolean condition.

**Environment-specific build failure**

The production build encountered an `EPERM` error while resolving an unrelated parent-directory dependency.

I used AI to assist with diagnosing the resolution issue and implementing an explicit client-side webpack alias for `process`.

Subsequent production-build verification completed successfully.

### Outcome

I established a functional backend with validated inputs, transactional updates, concurrency protection, customer-facing tracking and automated test coverage.

---

## How I Maintained Ownership Throughout Development

Throughout the assignment, I treated AI as an implementation and problem-solving tool rather than delegating the entire development process through a single unrestricted prompt.

I retained responsibility for:

- Defining the development sequence and implementation priorities.
- Establishing task boundaries before implementation.
- Approving business and technical decisions.
- Maintaining requirement traceability.
- Establishing acceptance criteria and verification checkpoints.
- Provisioning the external database and configuring the environment.
- Addressing workspace and infrastructure concerns.
- Directing testing activities and defining restrictions for live database verification.
- Maintaining visibility into implementation progress, technical issues and corrective actions.

I used AI primarily to accelerate:

- Technical research and compatibility analysis.
- Requirements structuring and ambiguity identification.
- Code implementation.
- Automated test generation.
- Execution of verification commands.
- Debugging and troubleshooting.
- Documentation.

I deliberately separated implementation phases so that individual components could be verified before introducing additional complexity.

---

## My Verification Approach

I treated verification as part of the development process rather than something to perform only after completing the application.

My verification strategy included:

- Requirement traceability.
- Sample-data integrity checks.
- Database seed idempotency.
- Isolated domain-level unit testing.
- Cross-timezone test execution.
- Mocked backend service testing.
- Read-only live API smoke testing.
- TypeScript compilation.
- ESLint checks.
- Production-build verification.
- Environment and credential-exclusion checks.
- Incremental Git history.

At the completion of Phase 4, all 51 automated tests passed, and type-checking, linting and production-build verification were successful.

I used automated and AI-assisted verification extensively. These results represent executed checks and are distinct from independent manual code review.

---

## My Reflection on AI-Assisted Development

This assignment gave me an opportunity to explore how AI can be integrated into a structured software engineering workflow.

I found that the value of AI extended beyond generating code. It helped me explore technical alternatives, accelerate implementation, troubleshoot unfamiliar issues and establish automated test coverage.

At the same time, the development process reinforced the importance of defining clear requirements, resolving business ambiguities before implementation and establishing explicit acceptance criteria.

Breaking the application into independently verifiable components allowed me to approach an unfamiliar technology stack in a more organized manner and manage implementation complexity.

My key takeaway is that effective AI-assisted development requires more than writing prompts. It requires understanding the problem, making decisions, defining constraints, directing implementation and establishing evidence that the resulting application behaves as intended.

My objective throughout this assignment was to use AI to improve development efficiency while retaining responsibility for the engineering process and the delivered application.
