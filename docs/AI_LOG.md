# AI Log

Factual record of AI contributions, candidate verification, and corrections. Do not fabricate entries, errors, or verification steps.

## Entries

### 2026-12-29 — Project Initialization

- **Scope requested:** Inspect workspace, create `AGENTS.md` and five `docs/` files, verify Node.js/npm/Git versions, and report environment concerns.
- **AI contributions:**
  - Inspected workspace directory (confirmed empty) and checked Node.js (`v22.12.0`), npm (`11.7.0`), and Git (`2.47.1.windows.2`) versions.
  - Created `AGENTS.md`, `docs/REQUIREMENTS.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/AI_LOG.md`, and `docs/INTERVIEW_NOTES.md`.
  - Flagged OneDrive sync path, missing `.git` directory, and Node.js version verification note for upcoming scaffolding.
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** Candidate moved workspace out of OneDrive to `c:\Users\shiva\Projects\papertrail` before the next task.

### 2026-12-29 — Requirements, Sample Data & Ambiguity Analysis

- **Scope requested:** Populate `docs/REQUIREMENTS.md`, create `data/orders.json` with exact 12 supplied records, add requirement traceability checklist, record pending ambiguous rules/data issues in `docs/DECISIONS.md`, verify JSON integrity, and update `docs/PROGRESS.md` and `docs/AI_LOG.md`. No scaffolding, dependencies, DB setup, or business logic.
- **AI contributions:**
  - Populated `docs/REQUIREMENTS.md` with the complete Globeia assignment brief, placement-team deadline (`2026-12-30 13:00 IST`), college-email submission requirement, assessment rubric, and requirement traceability checklist (`FR-01`–`FR-12`, `BR-01`–`BR-08`, `P2-01`–`P2-02`, `NFR-01`–`NFR-03`, `SUB-01`–`SUB-11`).
  - Created `data/orders.json` preserving all 12 records verbatim (including `PT-1003` trailing space/mixed-case email, `PT-1007`/`PT-1008` duplicate-looking fields, `PT-1009` missing `holdReason`, and `PT-1006` Saturday `receivedOn`).
  - Ran a Node.js verification script checking JSON parsing, count (`12`), unique references (`12`), exact object keys, duplicate non-reference content (`PT-1007` and `PT-1008`), date weekdays, and working-day due dates relative to `2027-01-11`.
  - Documented 19 pending decisions (`P-001`–`P-019`) in `docs/DECISIONS.md` without resolving them.
  - Updated `docs/PROGRESS.md` (including updated workspace path and submission timeline).
- **Candidate verification:** _Pending._
- **Corrections / adjustments:** _None yet._
