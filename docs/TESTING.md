# Testing

This document exists so that the test suite can be inspected without reading the source. It lists
what is tested, how to run it, what continuous integration does with it, and where the evidence of a
passing run lives.

## Summary

| Suite | Files | Tests | Framework | Needs |
| --- | --- | --- | --- | --- |
| Backend integration and unit tests | 16 | 101 | Vitest 2 + Supertest | PostgreSQL database `rewear_test` |
| Frontend unit and component tests | 28 | 135 | Vitest 4 + Testing Library + jsdom | nothing (no network, no database) |
| **Total** | **44** | **236** | | |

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

The frontend suite is **timezone-independent** — it passes in UTC, in Dhaka (+06:00) and in any
negative offset. Assertions about month buckets build their dates from local parts, because "which
month was this?" is a local question: an action logged at 00:30 on 1 February belongs to February even
though UTC still says 31 January. To confirm on your own machine:

```
set TZ=Asia/Dhaka && npm test     (Windows cmd)
TZ=Asia/Dhaka npm test            (macOS / Linux)
```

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

- **Actions tab** — `https://github.com/K-RoY-01/ReWear/actions` lists every run, per commit and per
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
| `outfit-preview-garments.test.ts` | 4 | Preview garments: the cap of three, the `pending:` marker, and unowned `itemIds` |
| `transaction-handover.test.ts` | 4 | Sale and donation both hand the garment over; a sale closes only when buyer confirms; a declined order returns it |
| `departed-garment-guards.test.ts` | 5 | An exchange cannot complete with one side empty; a departed garment cannot be worn or listed again |
| `wardrobe-analysis.test.ts` | 8 | Item CRUD, wear logging, analysis persistence, ownership |
| `uploads.test.ts` | 4 | Type and size limits, upload-asset registry |
| `provider-image.test.ts` | 5 | Image payload handling for the AI provider |
| `ai-provider-failure.test.ts` | 2 | Timeout, error and labelled-fallback behaviour |
| `notifications.test.ts` | 3 | Creation, read state, isolation between users |
| `journey.test.ts` | 3 | End-to-end user journey across features |
| `retry-policy.test.ts` | 4 | A timed-out attempt is never retried; only transient failures are, with a bounded count |

### Frontend (`tests/`)

| File | Tests | Area |
| --- | --- | --- |
| `validation.test.ts` | 9 | Form validation schemas, including the analyzer review regression |
| `api-client.test.ts` | 8 | Request wrapping, error mapping, session recovery, AI request budget |
| `login-page.test.tsx` | 6 | Sign-in form behaviour and accessibility labels |
| `month-labels.test.ts` | 4 | Month labels carry the full year; a date keys to its own **local** month, whatever the runner's timezone |
| `remember-me.test.ts` | 5 | "Remember me" chooses localStorage or sessionStorage; sign-out clears both |
| `tailwind-spacing.test.ts` | 1 | No fractional height/width class that Tailwind 3 silently drops |
| `listing-form-link.test.tsx` | 4 | The wardrobe-item picker is a live choice, sends the link, and degrades honestly |
| `sustainability-charts.test.ts` | 8 | Score bar measures between levels; activity colours are stable |
| `sustainability-series.test.ts` | 5 | The cumulative line adds circular actions, outfits and analyses |
| `analyzer-reuse.test.tsx` | 5 | Re-analysis carries the source item and its photo through the draft |
| `transaction-lifecycle.test.ts` | 3 | A completed exchange/donation/resale updates the garment's status |
| `exchange-swap.test.ts` | 1 | A completed exchange moves both garments between the two wardrobes |
| `wardrobe-scope.test.ts` | 3 | Departed garments leave the active wardrobe and appear under "Past items" |
| `wardrobe-quick-filters.test.ts` | 4 | The analysed / rarely-worn badges filter the same set they count |
| `outfit-selection.test.ts` | 6 | Every generated outfit contains a garment the user selected; departed garments never appear |
| `outfit-client-guard.test.ts` | 2 | The browser rejects server outfits that omit the selection |
| `marketplace-currency.test.ts` | 3 | Prices are taka end to end; legacy USD listings are relabelled on load |
| `profile-email.test.ts` | 6 | A changed email is saved, normalised, uniqueness-checked, and works at sign-in |
| `marketplace-location-filter.test.tsx` | 8 | Location is a live search: partial words match, suggestions fill the field, free text still filters |
| `outfit-pending-item.test.ts` | 6 | A garment that was analysed but never saved can be styled against the wardrobe, is never written to it, and blocks saving the look |
| `outfit-one-per-slot.test.ts` | 7 | No outfit repeats a body slot: one bottom, one top, a dress instead of both, and a hand-picked garment keeps its slot |
| `outfit-api-slot-repair.test.ts` | 4 | A live-model outfit with two pairs of trousers is repaired, not shown, and the user's own choice wins the slot |
| `modal-focus.test.tsx` | 4 | Typing in a dialog never moves the caret, whatever the parent re-renders; Escape closes and focus is restored |
| `delivery-cod.test.ts` | 8 | Buy now captures an exact address; the order closes only when the buyer confirms receipt, and cancelling re-lists the item |
| `sale-two-party-handover.test.ts` | 4 | A sale needs both sides: dispatch by the seller, confirmation by the buyer, and a decline that returns the garment |
| `departed-garment-guards.test.ts` | 5 | A swap refused with one side empty; a departed garment cannot be worn or listed again, and an owned one still can |
| `dashboard-empty-state.test.tsx` | 3 | A new account sees an empty-wardrobe message and an add-item CTA, not a blank dashboard |

## What is not covered by automation

Automated tests do not cover visual layout, real browser rendering of charts, or true end-to-end
behaviour against a live AI provider. Those are covered by the manual verification record in
[PROJECT-REPORT.md](PROJECT-REPORT.md) and the screenshots in [screenshots/](screenshots/).
