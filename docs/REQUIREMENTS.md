# Requirements

Original assignment requirements and acceptance criteria for **PaperTrail** (Globeia engineering internship take-home task). This document is the source of truth for scope.

## Assignment Metadata

- **Role:** Full-stack / software engineering internship (4th-year students; interns who perform well may be offered a full-time role).
- **Brief time guidance:** Plan for 5–6 hours in total, spread over a few days (~3.5h Part 1, ~1h Part 2, ~1h submission). _(Internal project cap per `AGENTS.md`: strict 10-hour development budget.)_
- **Original brief deadline field:** `[date and time, IST]`
- **Actual deadline (placement team):** **Wednesday, 30 December 2026, at 1:00 PM IST**
- **Submission email requirement:** Must submit using the **candidate's college email address**.
- **Submission form:** https://docs.google.com/forms/d/e/1FAIpQLSce_jv1quTnnFE5EDt2K-3uRr1rmXlwe0grjvCzD2LoZLpyjA/viewform
- **Questions contact:** sourabh@globeia.com ("Asking a good question never counts against you.")
- **Ownership note:** Company and data are invented. Globeia will not use the code in its products, and the candidate is free to keep it in their portfolio.

## Source Assignment Summary (Scenario)

PaperTrail helps people get official documents, such as police certificates, for jobs and visas abroad. Its operations team tracks every order in a spreadsheet. Late orders get noticed too late, and customers keep writing in to ask where their order is.

Each service has a target, counted in working days (Monday to Friday, ignore public holidays). **Day 1 is the first working day after the order is received.**

| Service | Code | Target (working days) |
| --- | --- | --- |
| Police certificate | `POLICE_CERT` | 10 |
| Apostille | `APOSTILLE` | 7 |
| Fingerprinting | `FINGERPRINT` | 3 |

An order moves through five stages, one step at a time:

1. Received (`RECEIVED`)
2. Documents checked (`DOCS_CHECKED`)
3. Submitted (`SUBMITTED`)
4. Issued (`ISSUED`)
5. Delivered (`DELIVERED`)

An order can go **On hold** (`ON_HOLD`) from any stage except `DELIVERED`, and a **reason is required**. When the hold ends, the order returns to the stage it left (`heldFrom`).

## Core Functional Requirements

### Part 1: Core App (~3.5 hours)

1. **Sample data import:** Load the 12 supplied sample orders (saved verbatim at [data/orders.json](../data/orders.json)) into a relational database.
   - `stageSince`: the date the order entered its current stage.
   - `neededBy`: the date the customer says they need the document (nullable).
   - `heldFrom`: the stage an on-hold order left (nullable).
   - `holdReason`: reason for hold (nullable in raw data; see open questions).
2. **Operations order list:**
   - Show each order's stage, due date, and whether it is **late** or **at risk**.
   - Filter by **stage**.
   - Filter by **late** or **at risk**.
   - **Late:** the due date has passed and the order isn't delivered.
   - **At risk:** the order is due today or within the next 2 working days.
3. **Order state transitions (server-enforced):**
   - Move an order to its next stage (one step at a time).
   - Put an order on hold (from any stage except `DELIVERED`, reason required).
   - Take an order off hold (returns to `heldFrom`).
   - The **server must reject** moves that break the rules, even if someone calls the API directly.
4. **Order history (audit log):**
   - Record each change made in the app: **what changed**, **when**, and **who did it**.
   - A typed name is enough; no login/authentication is required.
5. **Customer status page:**
   - A customer enters their **order reference** and **email**.
   - Shows where the order stands, **in words they'd understand**.
   - Must consider **what a customer shouldn't see** (avoid leaking internal operational details or other customers' information).
6. **Automated tests:**
   - A few automated tests for the rules most likely to break.
7. **Configurable reference "today" date:**
   - Treat **Monday 11 January 2027** (`2027-01-11`) as today so everyone's results can be compared.
   - Make this date **easy to change in one place**.
8. **Untidy data & open rules:**
   - The sample data is intentionally untidy and some rules are left open on purpose. When something is unclear, make a sensible choice and write it down.

### Part 2: Solve an Open Problem (~1 hour)

The operations lead asks:

> "I start at 9 am with 40 open orders and time to work on 10. Which 10 should I pick?"

- Build the **smallest thing in the app** that helps her answer this. There is no single right answer.
- In the `README.md`, explain in **up to 200 words**:
  1. How the solution picks the orders, and why.
  2. One case where it would pick badly.
  3. What you'd ask her before building more.

## Tool & Engineering Requirements

- Use **TypeScript**, with **React or Next.js** for the pages, and a **relational database** (PostgreSQL or SQLite). The rest is candidate's choice.
- Use **at least one tool you've never used before** (brief suggests NestJS, Prisma, Redis, BullMQ, or any tool that fits; TypeScript/React also count if new).
- AI tools (e.g., Claude, ChatGPT, Cursor) are permitted, but the candidate is responsible for everything submitted and must explain and modify the code live during a 30-minute call if shortlisted.
- Visual polish is **not** scored, as long as the app is easy to use.

## Submission & Assessment Requirements (~1 hour)

### Deliverables

1. **GitHub repository link.** Commit as you go (incremental commits showing how the work developed). A hosted version is welcome.
2. **README** covering:
   - How to run the app and its tests, in **three commands or fewer** after cloning.
   - Choices made where the rules or data were unclear.
   - Part 2 explanation (up to 200 words).
   - The tool that was new to the candidate, how they learned it, and one thing that confused them.
   - How AI was used: what it did, what was checked, and one thing it got wrong or the candidate changed.
   - What is unfinished, what they'd do next, and roughly how long they spent.
3. **Demo video (3–5 minutes):** Showing the app and the **one piece of code** the candidate is proudest of. A plain screen recording is fine.
4. **Live interview readiness (if shortlisted):** 30-minute call walking through the work and making a small live change.

### Assessment Criteria

| Area | Weight | What Globeia looks for |
| --- | --- | --- |
| Problem solving and product thinking | 30% | Sensible choices where things are unclear, and a useful answer to Part 2 |
| Working code and code quality | 30% | It runs, follows the rules, and is easy to read and change |
| Learning something new | 20% | Used a new tool with understanding |
| Communication and ownership | 20% | Clear README and video, and honesty about gaps |

## Requirement Traceability Checklist

| ID | Category | Requirement | Status | Target / Evidence |
| --- | --- | --- | --- | --- |
| FR-01 | Part 1 | Store exact 12 sample orders in `data/orders.json` | Done | [data/orders.json](../data/orders.json) |
| FR-02 | Part 1 | Load sample orders into relational database | Pending | Seed script + Prisma schema |
| FR-03 | Part 1 | Operations order list displaying stage, due date, Late, and At risk | Pending | Ops list UI + SLA helper |
| FR-04 | Part 1 | Filter operations order list by stage | Pending | Ops list filter |
| FR-05 | Part 1 | Filter operations order list by Late / At risk | Pending | Ops list filter |
| FR-06 | Part 1 | Move order to next stage (single step forward only) | Pending | API + domain rules + UI |
| FR-07 | Part 1 | Put order on hold (not from `DELIVERED`, non-empty reason required) | Pending | API + domain rules + UI |
| FR-08 | Part 1 | Take order off hold (returns to `heldFrom`) | Pending | API + domain rules + UI |
| FR-09 | Part 1 | Server rejects invalid transitions even on direct API calls | Pending | API validation + unit/integration tests |
| FR-10 | Part 1 | Order history recording what changed, when, and who (typed name) | Pending | History table + API + UI |
| FR-11 | Part 1 | Customer status lookup by reference + email in plain language | Pending | Customer page + API |
| FR-12 | Part 1 | Protect internal / sensitive data from customer status view | Pending | Public DTO projection + tests |
| BR-01 | Rules | Working-day targets: `POLICE_CERT` 10, `APOSTILLE` 7, `FINGERPRINT` 3 (Mon–Fri, no holidays; Day 1 = next working day) | Pending | Date/SLA domain module |
| BR-02 | Rules | Five-stage linear flow: `RECEIVED` → `DOCS_CHECKED` → `SUBMITTED` → `ISSUED` → `DELIVERED` | Pending | Transition domain module |
| BR-03 | Rules | Hold allowed from any stage except `DELIVERED`; reason required; resume to `heldFrom` | Pending | Transition domain module |
| BR-04 | Rules | Late = due date passed and stage is not `DELIVERED` | Pending | SLA domain module |
| BR-05 | Rules | At risk = due today or within next 2 working days | Pending | SLA domain module |
| BR-06 | Rules | Configurable reference "today" date defaulting to `2027-01-11` in one place | Pending | Central config constant/env |
| BR-07 | Rules | Automated tests for rules most likely to break | Pending | Vitest test suite |
| BR-08 | Rules | Document sensible choices for ambiguous rules & untidy data | In Progress | [docs/DECISIONS.md](DECISIONS.md) |
| P2-01 | Part 2 | Minimal in-app feature answering which 10 of 40 open orders to work on first | Pending | Prioritization helper + UI |
| P2-02 | Part 2 | README explanation (≤200 words): how/why, one bad pick, one question to ask lead | Pending | Final `README.md` |
| NFR-01 | Tech | TypeScript + React/Next.js + relational DB (PostgreSQL/SQLite) | Pending | Project stack (`D-001`) |
| NFR-02 | Tech | Use at least one tool new to the candidate | Pending | Prisma / PostgreSQL / Next.js / TS (`D-001`) |
| NFR-03 | Quality | Simple, readable, explainable code ready for live interview changes | Pending | Ongoing + `INTERVIEW_NOTES.md` |
| SUB-01 | Submit | Incremental Git commits on GitHub repository | Pending | `git init` + commits + push |
| SUB-02 | Submit | Hosted version (optional / welcome) | Pending | Vercel deployment |
| SUB-03 | Submit | README: run app & tests in ≤3 commands after cloning | Pending | Final `README.md` |
| SUB-04 | Submit | README: unclear rules/data choices | Pending | Final `README.md` |
| SUB-05 | Submit | README: Part 2 explanation (≤200 words) | Pending | Final `README.md` |
| SUB-06 | Submit | README: new tool, how learned, one confusing thing | Pending | Final `README.md` |
| SUB-07 | Submit | README: AI usage (what it did, what was checked, one mistake/change) | Pending | Final `README.md` |
| SUB-08 | Submit | README: unfinished items, next steps, time spent | Pending | Final `README.md` |
| SUB-09 | Submit | 3–5 minute demo video (app + proudest code snippet) | Pending | Candidate recording |
| SUB-10 | Submit | Submit Google Form using **college email address** | Pending | Candidate submission |
| SUB-11 | Submit | Submit before **Wednesday, 30 December 2026, 1:00 PM IST** | Pending | Deadline tracking |

## Explicitly Out of Scope

Per `AGENTS.md`, do not add unless explicitly approved:

- Authentication / login
- Payment systems
- Email notifications
- Redis / BullMQ
- Microservices
- WebSockets
- Unrelated features

## Open Questions / Ambiguities

All identified ambiguous business rules and sample data inconsistencies are tracked as pending decisions in [docs/DECISIONS.md](DECISIONS.md) (`P-001` onward) and remain unresolved pending candidate approval.
