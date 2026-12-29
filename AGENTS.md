# AGENTS.md — PaperTrail

Persistent instructions for AI coding agents working on **PaperTrail** (Globeia Engineering Internship Assignment).

## Project Context

PaperTrail is an order-tracking application for an official document processing company. It helps an operations team track orders, identify delays, manage order progression, and prioritize daily work. Customers can independently check their order status.

- **Budget:** Strict 10-hour development budget.
- **Interview constraint:** The candidate must explain the code and modify it during a live technical interview. Prioritize simplicity, readability, correctness, and explainability.
- **Candidate background:** Prior React and JavaScript experience; new to Next.js, TypeScript, Prisma, and PostgreSQL.

## Approved Technology Stack

- Next.js (App Router)
- TypeScript
- React
- Tailwind CSS
- PostgreSQL (hosted on Neon)
- Prisma ORM
- Zod (input validation)
- Vitest (automated testing)
- Vercel (deployment)
- Git and GitHub (version control)

Use stable, mutually compatible versions. Verify compatibility before installing dependencies. Avoid unnecessary packages and experimental features.

## Engineering Principles

1. Follow the original assignment requirements as the source of truth.
2. Prioritize functional completeness and correctness over visual polish.
3. Do not overengineer.
4. Keep business logic separate from UI, API handlers, and database access.
5. Prefer small, readable functions with descriptive names.
6. Use TypeScript types appropriately. Avoid unnecessary use of `any`.
7. Enforce business rules on the server, not merely in the frontend.
8. Validate all external inputs.
9. Handle errors explicitly.
10. Never expose database credentials, secrets, or internal customer information unnecessarily.
11. Do not introduce new dependencies without a concrete justification.
12. Do not implement features outside the approved scope.
13. Never silently resolve ambiguous business requirements. Document the decision and request approval when necessary.
14. Do not fabricate test results, development history, learning experiences, or AI mistakes.
15. Preserve existing working functionality when implementing subsequent modules.

## Development Workflow

Work incrementally through separately approved tasks. For each task:

1. Inspect the existing repository and project documentation.
2. Identify relevant files and dependencies.
3. Implement only the requested scope.
4. Run relevant tests, type checks, and validation commands.
5. Report actual results and unresolved problems.
6. Explain important implementation decisions concisely.
7. Identify the files and functions the candidate should understand for the interview.
8. Recommend an appropriate Git commit message.
9. Stop after completing the approved task. Do not proceed to subsequent phases independently.

## Persistent Documentation

Keep these files concise, factual, and up to date:

- `AGENTS.md`: Persistent engineering and AI collaboration instructions.
- `docs/REQUIREMENTS.md`: Original assignment requirements and acceptance criteria.
- `docs/DECISIONS.md`: Approved business and technical decisions with reasoning.
- `docs/PROGRESS.md`: Current implementation status, pending tasks, and known issues.
- `docs/AI_LOG.md`: Actual AI contributions, candidate verification, and corrections.
- `docs/INTERVIEW_NOTES.md`: Concise implementation explanations and potential live modification scenarios.

The final `README.md` will be written separately near project completion.

## Scope Restrictions

- Do **not** add authentication, payment systems, email notifications, Redis, BullMQ, microservices, WebSockets, or unrelated features unless explicitly approved.
- Do **not** deploy, publish, push to GitHub, perform destructive database operations, or commit changes without explicit authorization.
