# Week 02 — Repository live, CI green, first two pull requests

**Dates:** 2026-12-08 → 2026-12-14
**Author:** Kanta Roy (2231209042), Simanta Dev Nath (2233500042)
**Branch / PR:** `docs/week-02-update`

## 1. Done this week

- **The real history is on GitHub.** `main` now holds the full project — source, tests,
  documentation, workflows — instead of the placeholder commit that was there at the end of
  week 01.
- **Continuous integration runs and passes.** `.github/workflows/ci.yml` executes two jobs on
  every push and pull request: the frontend job (typecheck, unit and component tests,
  production build) and the API job (Prisma client generation, typecheck, integration tests
  against a PostgreSQL 17 service container, build).
- **First defect found by the pipeline, fixed properly.** The API job died before running a
  single test with `Failed to load PostCSS config: Cannot find module 'tailwindcss'`. Vite
  walks upwards from `backend/` and picks up the frontend's root `postcss.config.js`, which
  needs two packages the backend job never installs. Fixed in `backend/vitest.config.ts` by
  disabling PostCSS plugins for backend tests (#1).
- **Documentation corrected against a real run.** `README.md` and `docs/TESTING.md` claimed
  12 files / 84 backend tests; the suite is 13 files / 88 tests. The missing
  `retry-policy.test.ts` row was added and the totals corrected to 37 files / 208 tests (#2).
- **The demo is published.** The Pages workflow builds the app in demo mode and deploys it,
  so the product can be shown to someone without a database or an API key.
- **Both pull requests were reviewed before merging** — one author, one reviewer, and the
  review comment records what was actually checked.
- **The backlog exists.** 14 issues covering CI hygiene, testing gaps, accessibility,
  quick-start verification and the showcase evidence, split between the two of us and tracked
  on a public project board.
- **Reviewed both pull requests before merge.** I approved #1 and #2 after reading the diffs,
  and merged them to `main` with merge commits, so the history keeps the author of the work
  separate from the person who merged it.
- **Wrote this update.** Week 02 is the first entry covering the period after the repository
  went public.

## 2. In progress

- **Test traceability** — mapping each test file to the requirement it protects, so a reader
  can see which part of the SRS the suite defends (#12).
- **Quick-start verification** — following `docs/RUNNING-LOCALLY.md` on a machine that has
  never run the project, and correcting every command that is wrong or ambiguous (#14).
- **CI hygiene** — the workflow builds but does not yet verify the build output, and it never
  runs the linter (#4, #5).

## 3. Blocked / risks

| Item | Blocked by | What I am doing about it |
| --- | --- | --- |
| Branch protection on `main` | Not yet enabled | Planning to require the CI check before merge; until then every PR is reviewed by hand |
| Test counts drifting again | Nothing enforces them | The counts are now written from terminal output; #12 makes the inventory checkable |
| AI provider quota (free tier) | Provider rate limits | The product keeps its labelled sample-engine fallback, so tests and demos never depend on quota |

## 4. Evidence

- Backend tests: `npm test` in `backend/` → **88 / 88 passing**, 13 files (PostgreSQL 17).
- Frontend tests: `npm test` at the repository root → **120 / 120 passing**, 24 files.
- Type-checking: `npm run typecheck` (root) and `npm run typecheck` (`backend/`) → **0 errors**.
- Production build: `npm run build` → success.
- CI runs: [Actions → CI](https://github.com/K-RoY-01/ReWear/actions/workflows/ci.yml) —
  both jobs green on `main`.
- Live demo: [k-roy-01.github.io/ReWear](https://k-roy-01.github.io/ReWear/) — demo mode,
  no database required.
- Review trail: [#1](https://github.com/K-RoY-01/ReWear/pull/1),
  [#2](https://github.com/K-RoY-01/ReWear/pull/2) — each with an approving review before merge.
- Board: [ReWear Development](https://github.com/users/simanta7/projects/1) — 14 issues,
  7 each.

## 5. Next week

- Add a lint step and a build-output check to CI (#4, #5).
- Make the OpenAPI document fail the build when it drifts from the routes (#6).
- Finish the accessibility pass on the sign-in and add-garment forms (#13).
- Assemble the showcase evidence pack (#16) — CI run, merged PRs, reviews, board, live URL.

---

_Update written in the same week it describes. Numbers above are copied from the terminal
output, not estimated._