# ReWear — Project Completion Report

**Project:** ReWear, an AI-assisted circular fashion platform
**Scope:** SDG 12 (primary), SDG 13, SDG 8
**Stack:** React 18 + TypeScript + Vite · Node 20 + Express + Prisma + PostgreSQL 17
**Status:** Feature-complete, tested, and running locally against a live database

---

## 1. Executive summary

ReWear is a full-stack web application that helps people get more wear out of the clothes they
already own. It was built on a pre-existing React interface that was preserved rather than replaced:
the visual design, navigation, tokens and motion vocabulary are unchanged, and the work added the
backend, the persistence, the real business rules and the tests behind the screens that already
existed.

Four features were delivered, and nothing else was invented:

1. **Clothing Analyzer** — photo in, structured garment attributes and a lifecycle recommendation out,
   with a mandatory human review step before anything is saved.
2. **Outfit Recommender** — outfits built exclusively from garments the user actually owns.
3. **Circular Marketplace** — exchange, donation, resale and repair service listings, with a
   request → accept → complete transaction state machine.
4. **Sustainability Dashboard** — an activity ledger, a score with a published formula, achievements,
   and six months of history, all computed from real rows.

The governing editorial rule throughout is that **the application never invents numbers**. There is no
carbon, water or waste figure anywhere in the product; no transaction exists that a user did not
create; and no AI output is shown without a label saying where it came from. These are not just
intentions — they are enforced in code and covered by tests.

Current state: **0 TypeScript errors** on both applications, **85 automated tests passing**
(67 backend integration, 18 frontend), a clean production build, and a browser sweep of all 18 routes
with **zero console errors, zero failed requests and zero broken images**.

---

## 2. What was asked for, and what exists

| Requirement | Where it lives | Status |
| --- | --- | --- |
| Keep the existing UI; no redesign or re-scaffold | `src/` preserved; 28 screens intact | Done |
| Exactly four features, no chatbot | `src/features/*` | Done |
| Real persistence, not mocks | PostgreSQL + Prisma, 18 models | Done |
| Server-side authorisation, never trust the client | `src/services/*` + 60 integration tests | Done |
| Score with an explicit disclaimer | `sustainability-score.service.ts` | Done |
| No invented carbon / water / waste numbers | enforced + tested | Done |
| Automated tests | 60 backend, 18 frontend | Done |
| OpenAPI documentation | `/api/docs`, `/api/docs/openapi.json` | Done |
| Seed data | `prisma/seed.ts` (`npm run seed`) | Done |
| `.env.example` for both apps | `backend/.env.example`, `.env.example` | Done |
| Deployment notes | `docs/DEPLOYMENT.md` | Done |
| Rule 25: unconfigured services still integrate, with a labelled fallback | OpenAI + Cloudinary fallbacks | Done |
| No secrets exposed to the client | bcrypt, hashed session tokens, server-only env | Done |

---

## 3. Architecture

```
React SPA ── HTTP/JSON ──▶ Express API ── Prisma ──▶ PostgreSQL
    │                          │
    │                          ├──▶ OpenAI (optional)  ──┐
    │                          ├──▶ Cloudinary (optional)│── labelled fallback
    │                          └──▶ local disk ──────────┘
    └── localStorage dataset (demo mode, no API configured)
```

Three decisions explain most of the code:

**One service layer, two back ends.** Every feature has a service with two branches: one over
`localStorage` (demo mode) and one over REST (API mode). Screens call the service and never know which
is active. That is what allowed the backend to be added without touching 28 screens, and it keeps the
frontend usable as a standalone demo.

**The API owns the invariants.** Ownership, state transitions and ledger writes are decided on the
server. The client can request a transition; it cannot perform one. Foreign keys and unique
constraints back this up in the database itself (one wear per garment per day, no duplicate outfit
combinations, no double-counted activity).

**Responses are envelopes.** Every response is `{success, data}` or `{success: false, code, message,
details}`. The envelope is unwrapped once, in `src/lib/api-client.ts`, rather than at forty call sites.

---

## 4. Data model

18 models and 24 enums in `backend/prisma/schema.prisma`.

| Group | Models |
| --- | --- |
| Identity | `User`, `AuthSession`, `PasswordResetToken` |
| Wardrobe | `ClothingItem`, `ClothingAnalysis`, `WearEvent` |
| Styling | `SavedOutfit`, `OutfitItem`, `OutfitRecommendation` |
| Marketplace | `MarketplaceListing`, `MarketplaceRequest`, `CircularTransaction` |
| Type detail | `DonationRecord`, `RepairRecord` |
| Sustainability | `SustainabilityActivity`, `SustainabilityScoreSnapshot` |
| Platform | `AppNotification`, `UploadAsset` |

Relationships that carry real meaning:

- `ClothingAnalysis` is history, not a column. A garment can be analysed repeatedly, and the confirmed
  analysis is stored alongside the item rather than overwriting its history.
- `OutfitItem` is the join between a saved outfit and real wardrobe rows, so an outfit can never
  reference a garment that does not exist or is not owned.
- `CircularTransaction` is the only place a listing can reach `COMPLETED`. Completion is deliberately
  not reachable from the request endpoint, so the ledger, the listing and the request can never
  disagree.
- `SustainabilityActivity.dedupeKey` makes ledger writes idempotent: retrying a completion cannot
  award the points twice.

---

## 5. Feature implementation

### 5.1 Clothing Analyzer

The upload is recorded server-side (`UploadAsset`) before analysis, and the analyze endpoint accepts
only URLs that exist in that table for the current user. A client therefore cannot point a garment at
an arbitrary remote image or probe someone else's uploads.

The model's output is parsed by a Zod schema before any business logic sees it. Invalid output becomes
`AI_INVALID_RESPONSE` instead of a corrupted record. Material is always hedged — *"Possibly a wool or
acrylic knit"* — never asserted, because fabric cannot be verified from a photo.

When the engine cannot read the photo it returns `Needs Manual Review` and asks for a description
rather than guessing. Saving requires the user to review the fields and tick a confirmation box; the
item and its analysis history are then written in a single transaction.

### 5.2 Outfit Recommender

Preferences (occasion, style, weather, colour, comfort, "use underused items", excluded items) are
sent to the API, which validates that every item id in the response belongs to the requesting user.
Forged or foreign ids are rejected with a list of the offending ids. Each request is recorded in
`OutfitRecommendation` as an audit trail, including which engine answered.

Saving an outfit de-duplicates identical combinations, so a user pressing "save" twice does not end up
with two identical outfits and two activity entries.

### 5.3 Circular Marketplace

Four listing types with type-specific validation: Exchange needs an exchange preference, Sale needs a
price, Repair/Upcycling needs a service type, Donation needs neither.

State machine, enforced server-side:

```
Request:      Pending ──accept──▶ Accepted ──▶ Completed
                 ├──decline──▶ Rejected
                 └──cancel───▶ Cancelled

Listing:      Active ──accept──▶ Pending ──complete──▶ Completed
                 ▲                  │
                 └────cancel────────┘

Transaction:  Active ──▶ Completed | Cancelled
```

Rules that are tested rather than assumed: you cannot request your own listing; a duplicate open
request is refused but a retry after cancelling is allowed; only the owner may accept or decline; only
the requester may cancel; accepting twice is a conflict; completing a request directly is refused
because completion must go through the transaction; a listing with transaction history cannot be
deleted, only deactivated.

### 5.4 Sustainability Dashboard

Counts come from the `SustainabilityActivity` ledger, written by the features themselves (wear event,
completed exchange, saved outfit, confirmed analysis) and by deliberate manual logging. The score,
level, achievements, six-month history, activity distribution and wardrobe usage are all derived from
those rows. Nothing is padded, and months with no activity show zero rather than an estimate.

---

## 6. The sustainability score

Published to the client in the API response, so the dashboard can explain itself:

| Action | Points | Cap |
| --- | --- | --- |
| Clothing repaired | 12 | 48 |
| Exchange completed | 15 | 45 |
| Clothing donated | 10 | 30 |
| Clothing upcycled | 14 | 28 |
| Resale completed | 8 | 24 |
| Clothing recycled | 6 | 18 |
| Clothing reused | 2 | 20 |
| Outfit saved | 2 | 10 |
| Clothing analysed | 1 | 5 |

Maximum 222. Caps prevent farming a single action into a high score. Levels: Seedling 0, Sprout 40,
Cultivator 90, Steward 150, Guardian 200.

The computation is a pure function of the ledger, so the same input always produces the same score —
asserted by a test that runs it twice. Every score response carries the same disclaimer verbatim:

> This is an application activity score based on actions you completed in ReWear. It is not an
> official sustainability rating, and it does not measure carbon, water or waste.

---

## 7. Security and authorisation

| Concern | Implementation |
| --- | --- |
| Password storage | bcryptjs, cost 12; hash never serialised |
| Session tokens | 48 random bytes, only the SHA-256 hash is stored |
| Transport | httpOnly `SameSite=Lax` cookie (dev) / `SameSite=None; Secure` (prod), or Bearer |
| Session lifetime | 7 days, revoked on logout |
| Password change | Revokes every other session |
| Account enumeration | One identical message for unknown email and wrong password |
| Brute force | Separate credential rate limiter |
| Authorisation | Ownership checked in the service layer for every resource |
| Upload spoofing | Analysis and item creation accept only URLs recorded against the user |
| Secrets | Server-only env, validated by Zod at boot, never sent to the client |
| Logging | Pino redacts cookies and auth headers |

The ownership matrix — 404 for another user's wardrobe item, outfit or notification; 403 for another
user's request or transaction; 403 when editing a listing you do not own — is covered case by case in
`tests/marketplace.test.ts` and the other suites, not just documented.

---

## 8. AI integration and honesty

Rule 25 (unconfigured external services still receive a real integration plus a clearly labelled local
fallback) is implemented twice.

**Configured:** `openai` SDK, JSON response format, 45-second timeout, model from `OPENAI_MODEL`.
**Unconfigured:** a deterministic local heuristic engine that derives hints from the file name and any
description the user typed, and returns the identical schema.

Wiring the live provider exposed two defects that only appear against a real API:

- **Unreachable images.** The API passed its own `http://localhost:5000/uploads/...` URL to the
  provider, which cannot resolve it. Self-hosted images are now read from disk and inlined as base64
  data URLs; only genuinely public URLs are passed through. A path-traversal guard stops `/uploads/../../.env`
  from ever being read.
- **A misleading failure message.** A provider account with no credit returns HTTP 429, exactly like a
  rate limit, so the API told users to "try again shortly" — advice that could never work. Quota
  refusals now map to their own `AI_QUOTA_EXHAUSTED` code and message.

Because a funded key is not guaranteed, `AI_FALLBACK_ON_ERROR` (default on) lets a configured-but-failing
provider degrade to the labelled sample engine instead of breaking the feature. The response is still
marked `source: "demo"` and the label names the real cause, so nothing is ever passed off as a live
model result.

The label is not decorative — it is part of the contract:

- API: `source: "demo"`, `engineLabel: "Sample heuristic engine — demo data, not a live AI model"`.
- UI: a *"Demo sample result"* panel stating *"No live AI model was called."*

Both engines pass through the same validation, so nothing downstream can accidentally treat fallback
output as a real model result without also carrying its label.

The honesty rules the product enforces, and which the tests assert:

1. No invented environmental numbers — a test fails if any quantity with a unit appears in the
   sustainability payload, while requiring the "we do not measure these" disclaimer to be present.
2. No fabricated transactions — a transaction exists only when a real request was accepted.
3. No unlabelled AI.
4. Material is hedged or admitted unknown.
5. No guessing on unreadable photos.
6. The score is an activity score, always with its disclaimer.
7. Demo mode announces itself.
8. Nothing is saved without review.

---

## 9. Testing and verification

### Automated

| Suite | Tests | Focus |
| --- | --- | --- |
| `auth.test.ts` | 9 | Hashing, enumeration, session revocation, password change |
| `wardrobe-analysis.test.ts` | 8 | CRUD, isolation, upload proof, wear dedupe, fallback labelling |
| `outfits.test.ts` | 7 | Owned-items-only, forged ids, de-duplication, audit, isolation |
| `marketplace.test.ts` | 17 | Type validation, ownership, visibility, pagination, all transitions |
| `sustainability.test.ts` | 9 | Zero state, no environmental quantities, formula, caps, achievements |
| `notifications.test.ts` | 3 | Counts, read/read-all, isolation, notification generated by a real request |
| `uploads.test.ts` | 4 | Auth, relative URLs, 415 for wrong type, 413 for oversize |
| `journey.test.ts` | 3 | Photo → exchange → dashboard, exact score, OpenAPI contract |
| `provider-image.test.ts` | 5 | Local images inlined as data URLs, public URLs untouched, traversal refused |
| `ai-provider-failure.test.ts` | 2 | Provider refusal degrades to a labelled sample result, with the reason named |
| Frontend | 18 | API client, validation schemas, login page behaviour |

Backend tests run against a separate `rewear_test` database created by `prisma migrate deploy` in a
global setup, so they exercise the real schema. Each test provisions its own users; no suite depends on
execution order.

### Manual and browser verification

| Check | Result |
| --- | --- |
| `tsc --noEmit`, both apps | 0 errors |
| `npm run build` | Clean |
| 18-route Playwright sweep | 0 console errors, 0 failed requests, 0 broken images |
| Cross-user flow | Maya requests → Ayesha accepts → transaction → completed → ledger and score update |
| Analyzer flow | Upload 201 → analyze 200 → labelled result → confirm + save 201 → item in wardrobe |
| Seed integrity | 15 items, 5 listings, 4 requests, 2 transactions, 29 activities, 5 notifications |
| Ayesha's dashboard | 47 points, Sprout, 2 of 6 achievements, 22 re-wears, 1 repair, 1 donation |

Two genuine defects were found by this verification and fixed:

1. **Listing detail crashed on load.** The page expected a flat array of requests while the API groups
   them as `{sent, received}`; React Router surfaced a blank error boundary. Fixed by flattening and
   filtering in the service layer, where the shape mismatch belongs.
2. **Listing detail required a session.** A blanket `router.use(requireAuth)` had been placed above the
   detail route, so signed-out visitors could not open a shared listing link. Fixed by applying auth
   per route instead.

Both were invisible to the type checker and to the happy-path tests, and both were caught by driving
the real interface.

---

## 10. Deployment readiness

`docs/DEPLOYMENT.md` covers topology, environment variables, migrations, storage, reverse proxy
configuration, a security checklist and a release checklist. The short version:

- Serve the SPA and proxy `/api`, `/uploads`, `/seed` to the API from **one origin**, so cookies stay
  first-party and asset URLs stay relative.
- `VITE_API_BASE_URL` is baked in **at build time** — this is the most common Vite deployment mistake.
- `prisma migrate deploy`, never `migrate dev`, in production.
- `GET /api/health` reports the real integration modes rather than claiming everything is configured.

---

## 11. Known limitations

- **The AI is only as good as its configuration.** Without `OPENAI_API_KEY` the engine is a
  deterministic heuristic over the file name and description. It demonstrates the flow; it is not
  garment recognition. The UI says so.
- **A funded provider account is required for live output.** The integration was verified up to the
  provider call: the key authenticates (96 models visible) and the request is accepted, but an account
  with no remaining credit returns `429 insufficient_quota`. The app degrades to the labelled sample
  engine and names that reason; adding credit needs no code change.
- **Notifications are in-app only.** The table and inbox are real; email and push are not implemented.
- **Repair and donation records** exist as models but surface through the marketplace rather than as
  separate management screens.
- **No payment processing.** Sale listings record intent and price; money never moves.
- **Not load-tested.** Rate limits, indexes and pagination are production-shaped, but no performance
  testing was performed at scale.
- **The score is not a climate metric**, by design.

---

## 12. Conclusion

The project delivers the four requested features end to end, on the original interface, with real
persistence, server-side authorisation, published scoring rules, honest AI labelling and a test suite
that asserts the properties the brief actually cared about — ownership, traceability and the absence of
fabricated data. The result is an application that can be demonstrated live, audited line by line, and
deployed without rewriting the parts that make claims.

---

## Appendix A — Demo accounts

| Email | Password | Purpose |
| --- | --- | --- |
| `ayesha@rewear.app` | `rewear123` | Primary: 10 garments, 2 outfits, listings and requests |
| `rahim@rewear.app` | `rewear123` | Counterpart for exchanges and repair services |
| `maya@rewear.app` | `rewear123` | Second counterpart, so the marketplace looks populated |

## Appendix B — Key commands

```bash
# Backend
cd backend
npx prisma migrate deploy
npm run seed
npm run dev          # http://localhost:5000
npm test             # 60 integration tests

# Frontend
npm install
echo "VITE_API_BASE_URL=/api" > .env.local
npm run dev          # http://localhost:5173
npm test             # 18 tests
npm run build
```
