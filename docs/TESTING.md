# Testing

This document exists so that the test suite can be inspected without reading the source. It lists
what is tested, how to run it, what continuous integration does with it, and where the evidence of a
passing run lives.

## Summary

| Suite | Files | Tests | Framework | Needs |
| --- | --- | --- | --- | --- |
| Backend integration and unit tests | 12 | 84 | Vitest 2 + Supertest | PostgreSQL database `rewear_test` |
| Frontend unit and component tests | 4 | 26 | Vitest 4 + Testing Library + jsdom | nothing (no network, no database) |
| **Total** | **16** | **110** | | |

Coverage where it matters most: the sustainability scoring rules (including every cap), the ownership
and authorisation rules, the marketplace and request state machines, the AI provider failure paths and
the upload-asset check.

## Running locally

Backend, from the `backend` directory:

```
npm test
```

Frontend, from the repository root:

```
npm test
```

Useful variants: `npm run test:watch` while developing, `npm run test:coverage` for a coverage
report, and `npx vitest run tests/auth.test.ts` to run a single file. On Windows PowerShell,
`npx` may be blocked by the script-execution policy — use cmd, or call
`./node_modules/.bin/vitest` directly.

The backend suite expects the environment variables `TEST_DATABASE_URL` and `AUTH_SECRET`, and applies
the Prisma migrations to the test database in its global setup, so a fresh database is created from
scratch on every run. It never touches the development database.

## What CI does

`.github/workflows/ci.yml` runs on every push to `main` and on every pull request targeting `main`:

1. **Frontend job** — `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
2. **Backend job** — starts a PostgreSQL 17 service container, `npm ci`, `prisma generate`,
   `npm run typecheck`, `npm test` against the service database, then `npm run build`.

The job fails if any step fails, so a red cross on a commit means the code did not type-check, a test
failed, or the production build broke. A green tick means all three passed on a clean machine.

## Reading the evidence

- **Actions tab** — `https://github.com/KANTA-01/ReWear/actions` lists every run, per commit and per
  pull request, with per-test output available under the *Tests* step.
- **Commit list** — every commit on `main` shows the CI status next to its message; every pull request
  shows the same checks before it can be merged.
- **README badge** — mirrors the current state of `main`.

## Test inventory

### Backend (`backend/tests/`)

| File | Tests | Area |
| --- | --- | --- |
| `auth.test.ts` | 9 | Registration, sign-in, session issue/expiry/revocation, rate limits |
| `google-auth.test.ts` | 13 | OAuth start/callback, state and PKCE checks, account linking rules |
| `google-callback.test.ts` | 4 | Callback error paths and redirect contract |
| `marketplace.test.ts` | 17 | Listings, requests, transitions, ownership, conflict cases |
| `sustainability.test.ts` | 9 | Score calculation, per-action caps, levels, disclaimer |
| `outfits.test.ts` | 7 | Recommendation, rejected item identifiers, saved outfits |
| `wardrobe-analysis.test.ts` | 8 | Item CRUD, wear logging, analysis persistence, ownership |
| `uploads.test.ts` | 4 | Type and size limits, upload-asset registry |
| `provider-image.test.ts` | 5 | Image payload handling for the AI provider |
| `ai-provider-failure.test.ts` | 2 | Timeout, error and labelled-fallback behaviour |
| `notifications.test.ts` | 3 | Creation, read state, isolation between users |
| `journey.test.ts` | 3 | End-to-end user journey across features |

### Frontend (`tests/`)

| File | Tests | Area |
| --- | --- | --- |
| `validation.test.ts` | 9 | Form validation schemas, including the analyzer review regression |
| `api-client.test.ts` | 8 | Request wrapping, error mapping, session recovery, AI request budget |
| `login-page.test.tsx` | 6 | Sign-in form behaviour and accessibility labels |
| `month-labels.test.ts` | 3 | Month labels carry the full year; demo and API formats match |

## What is not covered by automation

Automated tests do not cover visual layout, real browser rendering of charts, or true end-to-end
behaviour against a live AI provider. Those are covered by the manual verification record in
[PROJECT-REPORT.md](PROJECT-REPORT.md) and the screenshots in [screenshots/](screenshots/).
