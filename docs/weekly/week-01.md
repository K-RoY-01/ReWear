# Week 01 — SRS completed and repository maintenance set up

**Dates:** 2026-11-02 → 2026-11-08
**Author:** Kanta Roy (2231209042), Simanta Dev Nath (2233500042)
**Branch / PR:** `docs/week-01-update`

## 1. Done this week

- **Software Requirements Specification completed** for version 1.0 —
  `docs/srs/ReWear-SRS.docx`. It follows the supplied IEEE/Wiegers template section by section
  (1–6 plus Appendices A–C) and contains 109 uniquely identified functional requirements, 33
  non-functional requirements, 7 interface requirements, 14 business rules and 10 tracked open
  questions, all traceable to the delivered code.
- **SRS derived from the implementation, not from intention.** The scoring tables in §4.7 were read
  out of `backend/src/services/sustainability-score.service.ts` (points, caps, levels, disclaimer),
  the interface inventory in §3.1 out of the router, and the security table in §5.3 out of the actual
  session and OAuth code. Where the product falls short (no mail transport, no admin console, no
  payments) the gap is stated in §6.5 rather than glossed over.
- **Installer toolchain finished**: `scripts/build-installer.mjs` produces a single-file
  `ReWear-complete-project.mjs` that unpacks, configures, migrates and starts the product on a clean
  Windows machine. Verified end to end on a second machine: 320 files written, 287 packages installed,
  demo mode serving on port 5173.
- **Google sign-in defect closed**: `AuthContext` no longer trusts stale local state after a
  full-page OAuth redirect; the client now recovers the session by asking the server. Regression tests
  cover the callback contract.
- **Documentation set**: `docs/README.md` (index of every document), `docs/TESTING.md` (test
  inventory and how to read CI results), `docs/weekly/` (this update and its template), plus the
  issue and pull-request templates under `.github/`.

## 2. In progress

- **Repository history**: the GitHub repository currently holds a single placeholder commit. The real
  history (source, tests, documentation) is committed locally and is being pushed this week together
  with the CI workflow, so that actions, tests and commits become inspectable on GitHub.
- **Issue board**: labels and the project board (Backlog / This week / In progress / In review / Done)
  are being created; the backlog is being written from the SRS requirement identifiers.

## 3. Blocked / risks

| Item | Blocked by | What I am doing about it |
| --- | --- | --- |
| Automated test evidence on GitHub | History not yet pushed | Pushing `main` with `.github/workflows/ci.yml` this week; the CI badge will then reflect every commit |
| Password-reset by e-mail | No mail transport in version 1.0 | Specified openly as TBD-01 in the SRS; reset currently completes in-product in development |
| AI provider quota (free tier) | Provider rate limits | The product has a labelled sample-engine fallback, so tests and demos never depend on quota |

## 4. Evidence

- Backend tests: `npm test` in `backend/` → **84 / 84 passing**, 12 files.
- Frontend tests: `npm test` at the repository root → **26 / 26 passing**, 4 files.
- Type-checking: `npm run typecheck` (root) and `npm run typecheck` (`backend/`) → **0 errors** in both.
- Production build: `npm run build` → success.
- Requirements document: `docs/srs/ReWear-SRS.docx` (14,500 words, 42 tables).
- CI definition: `.github/workflows/ci.yml` — frontend typecheck/test/build and backend
  typecheck/test/build against a PostgreSQL 17 service container.

## 5. Next week

- Enable branch protection on `main` so that a pull request cannot be merged with failing checks.
- Write the backlog as issues, one per SRS feature group, each carrying its requirement identifiers.
- Close the remaining SRS open questions that can be answered internally (TBD-05, TBD-07) and record
  the answers as decisions in `docs/PROJECT-REPORT.md`.
- Add two integration tests for the marketplace transaction progression, which is currently the least
  covered state machine.
