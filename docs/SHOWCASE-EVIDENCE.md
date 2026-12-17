# Showcase evidence pack

Everything a marker would ask for, in one place, dated.

Showcase: **19 December 2026**. Rehearsal: 18 December. Code freeze: 18 December, 18:00.

> Two sections are still open — the merge record and the rehearsal transcript. They are marked
> **PENDING** and are filled from the repository and the run-through, not written in advance. A pack
> that claims the rehearsal before it happened is worse than a pack with a gap in it.

## 1. What runs

| | |
| --- | --- |
| Deployed demo | <https://k-roy-01.github.io/ReWear/> |
| Local, full stack | <http://localhost:5000>, frontend and API on one origin |
| Local, developer mode | API on `:5000`, Vite on `:5173` |
| Database | PostgreSQL 17, database `rewear`, seeded |

Demo accounts, all with password `rewear123`:

| Account | Role in the data |
| --- | --- |
| `ayesha@rewear.app` | Primary: 10 garments, 2 outfits, listings, requests |
| `rahim@rewear.app` | Counterpart for exchanges and services |
| `maya@rewear.app` | Second counterpart, so the marketplace looks lived in |

## 2. What the demo shows

Fourteen beats, in order. The same list is used for the rehearsal, so a beat that fails in rehearsal is
a beat that gets fixed or reworded before Friday.

| # | Beat | Where | Who |
| --- | --- | --- | --- |
| 1 | Sign in and see a populated dashboard, not a blank one | `/login` → `/app` | Ayesha |
| 2 | Open the wardrobe: 15 items, with photos and statuses | `/app/wardrobe` | Ayesha |
| 3 | Log a wear and watch the activity ledger move | `/app/wardrobe/:id` | Ayesha |
| 4 | Upload a photo to the analyzer and get a labelled result | `/app/analyzer` | Ayesha |
| 5 | Correct a field, confirm, save: the item lands in the wardrobe | `/app/analyzer/result` | Ayesha |
| 6 | Ask for outfits; every garment in them is one Ayesha owns | `/app/outfits` | Ayesha |
| 7 | Browse the marketplace and filter by typing a partial area name | `/app/marketplace` | Ayesha |
| 8 | Send a request on a listing with a garment offered in return | `/app/marketplace/:id` | Ayesha |
| 9 | Accept that request; the listing and request both move | `/app/requests` | Rahim |
| 10 | Complete the exchange: each side receives the other's garment | `/app/transactions` | Rahim |
| 11 | Both wardrobes changed, and neither original is wearable again | `/app/wardrobe` | both |
| 12 | Sustainability score reflects only real recorded activity | `/app/sustainability` | Ayesha |
| 13 | A refused action: an exchange with nothing offered is blocked | `/app/marketplace/:id` | Ayesha |
| 14 | A departed garment cannot be worn or re-listed | `/app/wardrobe/:id` | Ayesha |

Beats 13 and 14 are there on purpose. A demo that only shows the happy path tells a marker less than
one that shows a rule being enforced.

## 3. What the suites say

Taken from the repository, not from memory. Re-run on the frozen commit before the showcase.

```bash
npm test                    # root: frontend unit and component tests
cd backend && npm test      # backend integration tests against rewear_test
```

| Suite | Files | Tests |
| --- | --- | --- |
| Frontend (Vitest, jsdom) | 29 | 139 |
| Backend (Vitest + Supertest, PostgreSQL) | 16 | 101 |
| **Total** | **45** | **240** |

CI runs both on every pull request, plus a typecheck on each side and a production build with its output
verified. Workflow files: `.github/workflows/ci.yml` and `.github/workflows/deploy-pages.yml`.

## 4. The merge record

18 merged pull requests, taken from the repository on 17 December 2026:
<https://github.com/K-RoY-01/ReWear/pulls?q=is%3Apr+is%3Amerged>

| PR | Merged | What it did |
| --- | --- | --- |
| #1 | 12 Dec | Ran the backend tests without the frontend's PostCSS config |
| #2 | 12 Dec | Corrected the documented test counts |
| #17 | 13 Dec | Added the week 2 project update |
| #18 | 13 Dec | Linked the project board from the README |
| #19 | 13 Dec | Failed the build job when the bundle is incomplete |
| #20 | 13 Dec | Added the showcase demo script |
| #21 | 15 Dec | Pinned the three-garment preview limit with tests |
| #25 | 15 Dec | Handed a sold or donated garment to the receiver |
| #22 | 16 Dec | Pinned the dashboard empty state with a component test |
| #26 | 16 Dec | Closed a sale only when the buyer confirms it arrived |
| #27 | 16 Dec | Brought the docs in line with the two-party handover |
| #28 | 16 Dec | Stopped an exchange emptying a wardrobe, and retired departed garments |
| #31 | 16 Dec | Recorded the test counts after the handover and guard fixes |
| #33 | 16 Dec | Rewrote the README and corrected its test counts |
| #34 | 17 Dec | Linked form errors to their field, with tests |
| #35 | 17 Dec | Mapped every test file to the requirement it protects |
| #36 | 17 Dec | Wrote the CI troubleshooting note |
| #37 | 17 Dec | Added a troubleshooting row for `psql` not being on PATH |

Every pull request in this project has an assigned reviewer and an approving review before merge. That
is a rule we set at the start of the week, and it held even when the reviewer and the author were the
only two people available.

## 5. The issue board

Source: <https://github.com/users/simanta7/projects/1>. State taken from the repository on 17 December
2026: **14 closed, 5 open.**

### Closed

| Issue | Closed | Outcome |
| --- | --- | --- |
| #3 Write the week 2 weekly update | 13 Dec | PR #17 |
| #4 Exercise the production build in CI | 13 Dec | PR #19: the build job now fails if `dist/index.html` or `dist/assets` is missing |
| #5 Run the linter in CI | 15 Dec | Closed as not planned: the typecheck and tests were already catching what the linter would, and a lint-only PR would have changed line endings across the repo |
| #7 Prove the preview garment limit | 15 Dec | PR #21 |
| #8 Pin the dashboard empty state | 16 Dec | PR #22 |
| #10 Record the demo walkthrough | 13 Dec | PR #20 |
| #11 Write the CI troubleshooting note | 17 Dec | PR #36 |
| #12 Map every test file to a requirement | 17 Dec | PR #35 |
| #13 Accessibility pass on two forms | 17 Dec | PR #34. Re-scoped after checking the premise: labels, `role="alert"` and focus were already in place |
| #14 Verify the quick start on a clean machine | 17 Dec | Fresh clone, fresh database, all eight checks; one friction point fixed in PR #37 |
| #15 Set up the project board | 13 Dec | PR #18 |
| #23 A completed resale or donation does not reach the receiver's wardrobe | 15 Dec | PR #25 |
| #29 An exchange can complete with nothing offered | 16 Dec | PR #28 |
| #30 A departed garment can still be worn and listed | 16 Dec | PR #28 |

### Open, and why

| Issue | Why it is still open |
| --- | --- |
| #6 Assert that every documented API path is a real route | A contract test against the OpenAPI document. After the showcase; the routes are exercised by the suites already |
| #9 Make the mobile marketplace layout usable | Real work, out of scope for this week |
| #16 Collect the showcase evidence pack | This document. It closes after the demo, because it is written from the demo |
| #24 Seeded garments and listings carry no visible demo badge | Known and stated in the demo rather than hidden |
| #32 Repair is one-sided | Recorded after walking the deployed demo. It is a code change with tests, and the freeze is 18 December |

Five open issues at a showcase is not a gap. Each one has a reason a marker can read, and none of them
pretends to be finished.

## 6. The rehearsal

**PENDING — fill after 18 December.**

| | |
| --- | --- |
| Date and time | |
| Who ran it | |
| Where | deployed demo / local |
| Beats that did not match the script | |
| What changed afterwards | nothing, or the specific fix |

The honest answer here is allowed to be "three beats failed and here is what we did". A rehearsal that
found nothing is usually a rehearsal nobody watched closely.

## 7. What we do not claim

Said out loud at the showcase rather than discovered by a question:

- **No carbon, water or waste figures.** The sustainability score measures in-app activity, and the app
  says so on every score it returns.
- **No payments.** Sales are cash on delivery: address, amount to collect, and two handover steps.
  ReWear never handles money.
- **The AI may be the labelled sample engine.** Without a provider key, the analyzer and recommender run
  a deterministic local engine and label every result as a sample. The screen says which one answered.
- **Repair is still one-sided** (#32). A repair can be completed by the person doing the work without
  the owner confirming anything. It should mirror the sale's two-party handover, and that is recorded,
  not hidden.
- **Seeded garments carry no visible demo badge** (#24), though seeded notifications and transactions do.
- **Nothing times out a stuck order.** If a buyer never confirms a dispatched sale, it stays in that
  state until somebody acts.
- **Not load-tested.** Rate limits, indexes and pagination are production-shaped, but this has run at
  demo scale only.
