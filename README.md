# ReWear — AI-Assisted Circular Fashion Platform

[![CI](https://github.com/K-RoY-01/ReWear/actions/workflows/ci.yml/badge.svg)](https://github.com/K-RoY-01/ReWear/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/K-RoY-01/ReWear/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/K-RoY-01/ReWear/actions/workflows/deploy-pages.yml)

> **Documentation:** [index of all documents](docs/README.md) · [requirements specification](docs/srs/ReWear-SRS.docx) · [testing](docs/TESTING.md) · [weekly updates](docs/weekly/README.md) · [repository guide](docs/GITHUB-SUBMISSION-GUIDE.md) · [project board](https://github.com/users/simanta7/projects/1)

A full-stack application that helps people get more wear out of the clothes they already own. It
combines an AI-assisted clothing lifecycle analyzer, an AI-assisted outfit recommender, a circular
marketplace (exchange / donation / resale / repair) and a transparent sustainability dashboard.

Built around **SDG 12** (Responsible Consumption and Production, primary), with **SDG 13** (Climate
Action) and **SDG 8** (Decent Work and Economic Growth) as secondary goals.

The project has one deliberate editorial rule that shapes every screen: **it never invents numbers.**
There are no carbon, water or waste figures anywhere in the product, no fabricated transactions, and
no unlabelled "AI" output. See [§17 Honesty rules](#17-honesty-rules-the-ui-and-api-enforce).

---

## Contents

1. [What this is](#1-what-this-is)
2. [Quick start](#2-quick-start)
3. [Repository layout](#3-repository-layout)
4. [Tech stack](#4-tech-stack)
5. [Configuration](#5-configuration)
6. [The four core features](#6-the-four-core-features)
7. [Domain model](#7-domain-model)
8. [API surface](#8-api-surface)
9. [Authentication and sessions](#9-authentication-and-sessions)
10. [Authorisation and ownership rules](#10-authorisation-and-ownership-rules)
11. [The sustainability score](#11-the-sustainability-score)
12. [AI integration and the labelled fallback](#12-ai-integration-and-the-labelled-fallback)
13. [Image uploads and storage](#13-image-uploads-and-storage)
14. [Demo mode](#14-demo-mode)
15. [Seed data](#15-seed-data)
16. [Testing](#16-testing)
17. [Honesty rules the UI and API enforce](#17-honesty-rules-the-ui-and-api-enforce)
18. [Accessibility and responsive behaviour](#18-accessibility-and-responsive-behaviour)
19. [Design system](#19-design-system)
20. [Deployment notes](#20-deployment-notes)
21. [Verification performed, and known limitations](#21-verification-performed-and-known-limitations)

---

## 1. What this is

| | |
| --- | --- |
| **Frontend** | React 18 + TypeScript + Vite single-page app (28 screens) |
| **Backend** | Node 20 + Express + Prisma + PostgreSQL REST API (63 source files) |
| **Auth** | Opaque session tokens, httpOnly cookie (or Bearer), bcrypt password hashing |
| **AI** | OpenAI vision when configured, otherwise a clearly labelled local heuristic engine |
| **Tests** | 101 backend integration tests (Supertest + Vitest), 135 frontend unit/component tests |

Four features, no chatbot:

1. **Clothing Analyzer** — upload a photo, get structured attributes and a lifecycle recommendation,
   correct anything that is wrong, then save to the wardrobe.
2. **Outfit Recommender** — recommend outfits built **only** from garments the user actually owns.
3. **Circular Marketplace** — list, browse, request, accept, complete, cancel; exchange, donation,
   resale and repair service listing types. Sales support **Buy now, cash on delivery**: the buyer
   enters an exact delivery address, the order reserves the listing, the **seller marks it
   dispatched**, and the **buyer confirms receipt** — only that second step records the cash
   collected and hands the garment over. A buyer who declines returns it and the listing goes back
   up. ReWear never takes a payment. Browsing filters by **location as you type** — a partial area
   name is enough, and the known cities appear as suggestions.
4. **Sustainability Dashboard** — activity ledger, score with published formula, achievements, and
   monthly history derived from real rows.

### A look at the running app

All screenshots are captured from the running application against the live PostgreSQL database, not
from a mockup.

| | |
| --- | --- |
| ![Landing](docs/screenshots/01-landing-hero.png) | ![Dashboard](docs/screenshots/05-dashboard-overview.png) |
| **Landing page** | **Dashboard** — 10 items, 47 points, Sprout |
| ![Analyzer result](docs/screenshots/08-analyzer-result.png) | ![Sustainability](docs/screenshots/14-sustainability.png) |
| **Analyzer** — labelled sample result, hedged material | **Sustainability** — derived counts, published rules |
| ![Marketplace](docs/screenshots/10-marketplace.png) | ![Listing detail](docs/screenshots/11-listing-detail.png) |
| **Marketplace** | **Listing detail** — request flow |

---

## 2. Quick start

> Setting this up on a fresh machine? Follow
> [`docs/RUNNING-LOCALLY.md`](docs/RUNNING-LOCALLY.md) instead — it covers
> prerequisites, database creation, a full troubleshooting table and the
> optional AI/Google configuration, in order.

> **In a hurry?** `ReWear-complete-project.mjs` (distributed separately, not in git) is this whole
> project in one file. With Node 20+ installed:
>
> ```bash
> node ReWear-complete-project.mjs           # full stack — needs PostgreSQL
> node ReWear-complete-project.mjs --demo    # interface only, no database
> ```
>
> It unpacks, installs, prepares the database, builds and serves on <http://localhost:5000>.
> `--help` lists the options.

### Everything local, both apps

```bash
# 1. API
cd backend
cp .env.example .env          # then set DATABASE_URL + AUTH_SECRET
npm install
npx prisma migrate deploy     # or `npm run prisma:migrate` while developing
npm run seed                  # optional but recommended: demo workspace
npm run dev                   # http://localhost:5000

# 2. Frontend (new terminal)
cd ..
npm install
echo "VITE_API_BASE_URL=/api" > .env.local   # talk to the API through Vite's proxy
npm run dev                   # http://localhost:5173
```

Sign in with **`ayesha@rewear.app` / `rewear123`** (see [§15](#15-seed-data)).

`VITE_API_BASE_URL=/api` makes the browser talk to Vite, which proxies `/api`, `/uploads` and `/seed`
to the API on port 5000. That keeps the session cookie same-origin and means no CORS configuration is
needed — including inside a hosted preview pane, where `localhost:5000` is not reachable from the
viewer's machine. See [§5](#5-configuration).

### Frontend-only (demo mode)

```bash
npm install
npm run dev        # no VITE_API_BASE_URL set → demo mode
```

Demo mode runs the entire product against a seeded local dataset in `localStorage`. Every screen,
including the analyzer and the marketplace state machine, works; nothing leaves the browser. It is
labelled where the claim matters: the dashboard carries a demo banner, and seeded notifications and
transactions carry a badge. Seeded garments and listings are not yet individually badged — issue
#24.

### Scripts

**Frontend**

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server on `0.0.0.0:5173` (works behind the preview proxy) |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run preview` | Serve the production build on `:4173` |
| `npm run typecheck` | TypeScript only, no emit |
| `npm test` | Vitest (jsdom) |
| `npm run test:coverage` | Coverage report |

**Backend**

| Script | Purpose |
| --- | --- |
| `npm run dev` | `tsx watch` on `0.0.0.0:5000` |
| `npm run build` | `tsc` → `dist/src/server.js` |
| `npm start` | Run the compiled server |
| `npm run prisma:migrate` | `prisma migrate dev` |
| `npm run seed` | Idempotent demo seed |
| `npm run db:reset` | Drop, re-migrate and re-seed the local database |
| `npm test` | Vitest + Supertest against a separate test database |
| `npm run typecheck` | `tsc --noEmit` |

---

## 3. Repository layout

```
.
├── src/                        # React app (existing design, extended not replaced)
│   ├── app/                    # router, route guards, providers
│   ├── components/             # 24 shared components (forms, layout, common)
│   ├── contexts/               # Auth, Toast, DemoMode
│   ├── features/               # one folder per feature (12)
│   │   ├── auth/  dashboard/  wardrobe/  clothing-analysis/
│   │   ├── outfit-recommender/  marketplace/  requests/  transactions/
│   │   └── sustainability/  notifications/  profile/  landing/
│   ├── lib/                    # api-client, images, validation, utils
│   ├── services/               # one service per feature + demo/ + http/
│   └── types/  constants/  mocks/
├── tests/                      # frontend unit + component tests
├── .arena/                     # verification scripts (not part of the app)
└── backend/
    ├── prisma/                 # schema (18 models, 24 enums), migrations, seed.ts
    ├── public/seed/            # seeded imagery served at /seed/*
    ├── uploads/                # local disk storage when Cloudinary is absent
    ├── src/
    │   ├── config/             # env schema, prisma client
    │   ├── routes/             # 12 route files
    │   ├── controllers/  services/  repositories/
    │   ├── middleware/         # auth, errors, rate limits, validation
    │   ├── validators/         # Zod request schemas
    │   ├── ai/                 # prompts, output schemas, fallback engine
    │   ├── integrations/       # OpenAI + Cloudinary clients
    │   └── openapi.ts          # OpenAPI 3 document
    └── tests/                  # 8 integration suites
```

Every service has two branches: a demo branch over `localStorage`, and an API branch over the REST
endpoints. Screens never know which one is active.

---

## 4. Tech stack

**Frontend** — React 18.3, TypeScript 5.6, Vite 6, Tailwind CSS 3.4, TanStack Query 5, React Router 6,
react-hook-form 7 + Zod 3, Recharts 2, Lucide icons. Tests: Vitest 4, Testing Library, jsdom.

**Backend** — Node 20, Express 4, TypeScript 5.6, Prisma 5.22 on PostgreSQL 17, Zod 3 validation,
Pino logging, Helmet, express-rate-limit, Multer, bcryptjs, `openai` and `cloudinary` SDKs. Tests:
Vitest 2 + Supertest 7.

**Why Postgres** — the domain is genuinely relational (items ↔ analyses ↔ outfits ↔ listings ↔
requests ↔ transactions ↔ activity ledger). Foreign keys and unique constraints carry invariants that
would otherwise live in application code.

---

## 5. Configuration

### Frontend (`/.env.local`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | *(empty)* | Empty ⇒ demo mode. `/api` ⇒ same-origin proxy (recommended). Full URL ⇒ direct API. |
| `VITE_CLOUDINARY_CLOUD_NAME` | *(empty)* | Optional unsigned direct uploads, demo mode only |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | *(empty)* | Requires the cloud name |
| `VITE_AUTH_TRANSPORT` | `cookie` | Set to `bearer` only if the API does the same |

`VITE_PROXY_TARGET` (optional, dev only) overrides the Vite proxy target; it defaults to
`http://127.0.0.1:5000`.

### Backend (`backend/.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `NODE_ENV` | `development` | |
| `PORT` | `5000` | |
| `DATABASE_URL` | — | **Required.** PostgreSQL connection string |
| `AUTH_SECRET` | — | **Required.** Long random string (32+ chars) |
| `AUTH_TRANSPORT` | `cookie` | `cookie` (httpOnly) or `bearer` |
| `SESSION_TTL_HOURS` | `168` | Session lifetime (7 days) |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allow-list |
| `PUBLIC_BASE_URL` | *(empty)* | Leave empty: asset URLs stay origin-relative and the client resolves them, which is what makes the dev proxy work. Set only when the API is on a different host and is **not** proxied. |
| `FRONTEND_DIST` | *(auto)* | Path to the built SPA. If it exists, one origin serves both the app and the API (see below) |
| `FRAME_ANCESTORS` | `'self' http://localhost:5173 … https://*.e2b.app` | CSP `frame-ancestors` for HTML routes |
| `OPENAI_API_KEY` | *(empty)* | Empty ⇒ labelled fallback engine |
| `OPENAI_MODEL` | `gpt-4o-mini` | Any vision-capable chat model |
| `OPENAI_TIMEOUT_MS` | `45000` | Per-request timeout |
| `AI_FALLBACK_ON_ERROR` | `true` | With a key configured, serve the labelled sample engine when the provider refuses. `false` ⇒ fail loudly. |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | *(empty)* | All three set ⇒ Cloudinary; otherwise local disk |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | *(empty)* | Both set ⇒ "Continue with Google" appears. Empty ⇒ password-only sign-in |
| `GOOGLE_REDIRECT_URI` | *(derived)* | Override only when the request host is not the registered callback URI |
| `UPLOAD_MAX_MB` | `6` | |
| `RATE_LIMIT_WINDOW_MINUTES` | `15` | |
| `RATE_LIMIT_MAX` | `600` | Whole-API requests per window |
| `AUTH_RATE_LIMIT_MAX` | `20` | Credential attempts per window |
| `AI_RATE_LIMIT_MAX` | `20` | AI calls per user per window |
| `SEED_EMAIL` / `SEED_PASSWORD` | `ayesha@rewear.app` / `rewear123` | Primary demo account |

`src/config/env.ts` validates all of this with Zod at boot and refuses to start on a bad value.

### One origin for app + API

If `dist/` exists (or `FRONTEND_DIST` points at it), the API also serves the built frontend: `/`
returns the app, deep links fall back to `index.html`, and `/api`, `/uploads`, `/seed` keep working.
That is how `http://localhost:5000` runs the whole product on a single port, and it is the deployment
shape recommended in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — cookies stay first-party and asset
URLs stay relative.

Served HTML gets its own CSP (`default-src 'self'`, scripts from `'self'`, `frame-ancestors` from
`FRAME_ANCESTORS`); JSON responses keep the stricter API policy. Hashed assets are cached for a year,
`index.html` never is.

### Asset URL resolution

Uploads and seed images are returned as **origin-relative** paths (`/uploads/...`, `/seed/...`). The
client's `resolveAssetUrl()` either leaves them relative (same-origin proxy) or prefixes the API
origin (API on another host). This is why the same build works locally, behind the preview proxy, and
against a separate API host without a rebuild.

---

## 6. The four core features

### 6.1 Clothing Analyzer

`/app/analyzer` → `/app/analyzer/result`

1. The photo is uploaded through the API, which records an `UploadAsset` for that user.
2. `POST /api/ai/analyze-clothing` validates the URL against that user's uploads and runs either the
   OpenAI vision model or the labelled fallback engine.
3. The result is parsed by a Zod schema before it touches business logic, so a malformed model reply
   becomes a clean `AI_INVALID_RESPONSE` error rather than a corrupted record.
4. The user reviews every field, can correct any of them, must tick a confirmation box, and only then
   can save. Saving writes the wardrobe item **and** the analysis history in one transaction.

Material is always hedged ("Possibly a wool or acrylic knit"), never asserted. When the engine cannot
read the photo it says so and asks for a manual review instead of guessing.

### 6.2 Outfit Recommender

`/app/outfits`, `/app/saved-outfits`

Preferences (occasion, style, weather, colour, comfort priority, "use underused items", items to
avoid) go to `POST /api/ai/recommend-outfits`. The response is validated such that **every item id in
every outfit belongs to the requesting user** — the server rejects forged ids and records the request
in `OutfitRecommendation` as an audit trail. Saving an outfit de-duplicates identical combinations and
links exactly the owned items.

**One garment per body slot.** A recommendation is a set of pieces worn *together*, so two pairs of
trousers in one look is not a bigger outfit — it is a mistake. The rule lives in
`src/lib/outfit-slots.ts` (mirrored on the server as `backend/src/ai/outfit-slots.ts`): each slot —
top (`Tops`/`Shirts`), bottom (`Trousers`), outer layer (`Jackets`), `Shoes`, `Bags`, `Accessories`,
`Others` — holds at most one garment, and a `Dresses` item replaces the top and the bottom at once.
It is enforced in four places: the demo heuristics refuse to add a second piece to a taken slot, the
response validator repairs a model answer by dropping the duplicate instead of rejecting the look,
the server gate does the same before it writes the audit row, and the swap picker only offers
garments that fit the slot being replaced. A hand-picked (or previewed) garment always wins its
slot, so the repair can never remove the piece the user pointed at.

**Garments that are not in the wardrobe yet.** Analysing a garment does not add it to the wardrobe.
If the user wants to see what it would look like with the clothes they already own, the analyzer
result page offers **"Preview outfits with this item"**, which opens the recommender in
`?preview=1` mode. The garment travels as `OutfitPreferences.extraItems` (max 3) under an id prefixed
`pending:`, joins the candidate pool for that one request, and is forced into every outfit returned.
It is **never written to the wardrobe**, and an outfit containing it **cannot be saved** until the
garment is saved for real — `save()` and the API both refuse with an explanation.

### 6.3 Circular Marketplace

`/app/marketplace`, `/app/listings`, `/app/marketplace/:id`

Four listing types with type-specific validation: **Exchange** needs an exchange preference, **Sale**
needs a price, **Repair/Upcycling** needs a service type, **Donation** needs neither. The state machine
is enforced server-side:

```
Request:  Pending ──accept──▶ Accepted ──▶ Completed
             │                    │
             ├──decline──▶ Rejected│
             └──cancel───▶ Cancelled ◀── transaction cancelled

Listing:  Active ──accept──▶ Pending ──complete──▶ Completed
             ▲                   │
             └────cancel─────────┘

Transaction: Active ──▶ Completed | Cancelled
```

Completing a request directly is refused — completion happens through the transaction, so the ledger
and the listing status can never disagree.

### 6.4 Sustainability Dashboard

`/app/sustainability`

Counts come from the `SustainabilityActivity` ledger, which is written by the features themselves
(wear event, completed exchange, saved outfit, confirmed analysis) and by manual logging. Score,
level, achievements, six-month history and wardrobe usage are all computed from those rows. See
[§11](#11-the-sustainability-score).

---

## 7. Domain model

18 models, 24 enums (`backend/prisma/schema.prisma`).

| Model | Purpose |
| --- | --- |
| `User`, `AuthSession`, `PasswordResetToken` | Accounts, revocable sessions, reset flow |
| `ClothingItem`, `ClothingAnalysis`, `WearEvent` | Wardrobe, analysis history, wear log |
| `SavedOutfit`, `OutfitItem`, `OutfitRecommendation` | Outfits, their items, recommender audit |
| `MarketplaceListing`, `MarketplaceRequest`, `CircularTransaction` | Circular marketplace |
| `DonationRecord`, `RepairRecord` | Type-specific detail for donation and repair flows |
| `SustainabilityActivity`, `SustainabilityScoreSnapshot` | Activity ledger, monthly score snapshots |
| `AppNotification`, `UploadAsset` | In-app notifications, proof of upload ownership |

Key constraints that are enforced by the database, not just by code:

- `WearEvent` is unique per `(userId, itemId, wornOn)` — one wear per garment per day.
- `OutfitItem` is unique per `(outfitId, clothingItemId)`.
- `SavedOutfit` de-duplicates identical item combinations per user.
- `SustainabilityActivity` carries a `dedupeKey` so an action cannot be double-counted.
- Listings and requests carry on-delete rules that preserve transaction history.

---

## 8. API surface

Base path `/api`. Interactive documentation at **`/api/docs`**, machine-readable OpenAPI at
**`/api/docs/openapi.json`**.

| Area | Endpoints |
| --- | --- |
| Health | `GET /api` , `GET /api/health` |
| Auth | `POST /api/auth/register` · `login` · `logout` · `forgot-password` · `reset-password` · `change-password` , `GET /api/auth/me` |
| Users | `GET /api/users/me` , `PATCH /api/users/me` · `/preferences` · `/notifications` |
| Wardrobe | `GET/POST /api/wardrobe` , `GET /api/wardrobe/counts` , `GET/PATCH/DELETE /api/wardrobe/:id` , `POST /api/wardrobe/:id/wear` , `GET /api/wardrobe/:id/analysis` |
| AI | `POST /api/ai/analyze-clothing` , `POST /api/ai/analyze-clothing/confirm` , `POST /api/ai/recommend-outfits` |
| Outfits | `GET/POST /api/outfits` , `GET/DELETE /api/outfits/:id` , `GET /api/outfits/recommendations` |
| Marketplace | `GET /api/marketplace/listings` (public, paginated, filterable) , `GET /api/marketplace/listings/:id` , `GET /api/marketplace/listings/mine` , `POST` · `PATCH` · `PATCH …/status` · `DELETE` , `GET /api/marketplace/locations` |
| Requests | `GET /api/requests` (returns `{sent, received}`) , `POST /api/requests` , `GET /api/requests/:id` , `PATCH /api/requests/:id/status` , `POST /api/requests/:id/cancel` |
| Transactions | `GET /api/transactions` , `GET /api/transactions/:id` , `PATCH /api/transactions/:id/status` |
| Deliveries | `POST /api/marketplace/listings/:id/purchase` (address in the body) , `GET /api/deliveries` , `GET /api/deliveries/summary` , `POST /api/deliveries` |
| Sustainability | `GET /api/sustainability/{summary,activities,monthly,activity-breakdown,score}` , `POST /api/sustainability/activities` , `POST /api/sustainability/score/snapshot` |
| Notifications | `GET /api/notifications` , `GET /api/notifications/unread-count` , `PATCH /api/notifications/read-all` , `PATCH/DELETE /api/notifications/:id` , `PATCH /api/notifications/:id/read` |
| Uploads | `POST /api/uploads/image` , `DELETE /api/uploads/image` |

Every response uses one envelope:

```json
{ "success": true,  "data": { } }
{ "success": false, "code": "CONFLICT", "message": "…", "details": [] }
```

Paginated collections return `{ items, pagination }` inside `data`. The frontend unwraps the envelope
and the pagination shape in the service layer (`src/lib/api-client.ts`), not at 40 call sites.

---

## 9. Authentication and sessions

- Passwords are hashed with **bcryptjs, cost 12**. The hash never leaves the server; no endpoint
  returns it and it is excluded from every serializer.
- Login issues an **opaque 48-byte random token**. Only its **SHA-256 hash** is stored in
  `AuthSession`, so a database leak does not hand out live sessions.
- Transport is an httpOnly, `SameSite=Lax` cookie (`rewear_session`) in development and
  `SameSite=None; Secure` in production, or an `Authorization: Bearer` header when
  `AUTH_TRANSPORT=bearer`.
- Sessions expire after 7 days, are revoked on logout, and **all other sessions are revoked when the
  password changes**.
- Login failures return one identical message for "unknown email" and "wrong password", so the
  endpoint cannot be used to enumerate accounts.
- Credential endpoints are rate-limited separately from the rest of the API.

### Google sign-in (optional)

`GET /api/auth/google/start` begins an OAuth 2.0 authorisation-code flow with **PKCE**; the callback
finishes by issuing the *same* opaque session cookie the password flow uses, so nothing downstream
(session resolution, guards, `me`, logout) is aware of which method was used.

How it is hardened:

- **State** round-trips in a short-lived httpOnly cookie and is HMAC-signed with `AUTH_SECRET`.
  A callback whose state does not match is refused — that is what stops login-CSRF, where an
  attacker completes a flow the victim never started.
- **The PKCE verifier never leaves the server**, so an intercepted authorisation code is useless on
  its own.
- **`email_verified` is checked explicitly** rather than assumed.
- **`prompt=select_account`** always shows the account chooser, so a shared laptop does not silently
  sign the next person in as the last one.

Account rules:

- First Google sign-in **creates** an account with `passwordHash = NULL`.
- A Google address matching an existing account is **linked** to it — Google has already proven
  control of the address, which is the same thing the password flow would have checked. Linking is
  additive: the existing password keeps working.
- An account already linked to a *different* Google id is **refused**, never silently re-pointed.
- A Google-only account cannot use the password form. Login says so by name instead of reporting a
  wrong password, and a password change is refused with an explanation.

Without `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` the feature is inert: `/api/auth/providers`
reports `google: false`, the button does not render, and `/auth/google/start` returns 404.

---

## 10. Authorisation and ownership rules

The client is never trusted for ownership. Rules are enforced in the service layer, and tests cover
each one:

| Rule | Behaviour |
| --- | --- |
| Another user's wardrobe item | `404` on read, update, delete |
| Another user's outfit | `404` on read, delete |
| Another user's notification | `404` on read, delete |
| Another user's request | `403` on read |
| Another user's transaction | `403` on read **and** on status change |
| Editing a listing you do not own | `403` (owner-only, distinct from 404 because the listing is public) |
| Requesting your own listing | `400` |
| Accepting/declining | Owner only |
| Cancelling a request | Requester only |
| Duplicate open request on the same listing | `409` |
| Accepting twice | `409` |
| Completing a request directly | `400` — completion must go through the transaction |
| Deleting a listing that has transaction history | `409` — deactivate instead |
| Image URL not uploaded by this user | `400` — checked against `UploadAsset` before analysis or save |

Public but safe: `GET /api/marketplace/listings` and `/listings/:id` are readable without a session,
but inactive listings are hidden from non-owners. Mutations require a session.

---

## 11. The sustainability score

The formula is published to the client so the dashboard can explain itself
(`GET /api/sustainability/score` returns `rules`, `breakdown`, `calculationVersion` and a
`disclaimer`).

| Action | Points | Cap |
| --- | --- | --- |
| Clothing repaired | 12 | 48 |
| Exchange completed | 15 | 45 |
| Clothing donated | 10 | 30 |
| Clothing upcycled | 14 | 28 |
| Resale completed | 8 | 24 |
| Clothing recycled | 6 | 18 |
| Clothing reused (re-wear logged) | 2 | 20 |
| Outfit saved | 2 | 10 |
| Clothing analysed | 1 | 5 |

`SCORE_MAX` = 222. Caps exist so a single action cannot be farmed into a high score. Levels:

| Level | Threshold |
| --- | --- |
| Seedling | 0 |
| Sprout | 40 |
| Cultivator | 90 |
| Steward | 150 |
| Guardian | 200 |

The computation is deterministic and pure — same ledger in, same score out — and is unit-tested
including its caps. `calculationVersion` is stored alongside snapshots so historical scores remain
interpretable if the formula ever changes.

**The score is an activity score, not an environmental measurement.** The API returns this text
verbatim with every score:

> This is an application activity score based on actions you completed in ReWear. It is not an
> official sustainability rating, and it does not measure carbon, water or waste.

---

## 12. AI integration and the labelled fallback

The brief's rule 25 — *unconfigured external services still get a real integration plus a clearly
labelled local fallback* — is implemented twice, once for each integration.

**With `OPENAI_API_KEY` set:** `openai` SDK, `response_format: json_object`, 45 s timeout, model from
`OPENAI_MODEL`. Output is parsed by `clothingAnalysisSchema` / `outfitResponseSchema` before use;
invalid output becomes `AI_INVALID_RESPONSE`.

**Any OpenAI-compatible provider works.** Set `OPENAI_BASE_URL` and the same client talks to Groq,
OpenRouter, Gemini's compatibility layer or a local Ollama — no code change, no paid account. Use
`OPENAI_MODEL` for the model name and put the provider's key in `OPENAI_API_KEY`.

```ini
# Groq (free tier, fast)
OPENAI_BASE_URL=https://api.groq.com/openai/v1
OPENAI_MODEL=llama-4-scout-17b-16e-instruct
```

Two details matter in practice:

- **Self-hosted images are inlined.** The provider cannot fetch `http://localhost:5000/uploads/...`,
  so anything we store is read from disk and sent as a base64 data URL (`integrations/image-source.ts`).
  Only genuinely public URLs are passed through. Without this, every live call fails with a vague
  "could not read that image" error.
- **Failures are distinguished.** A quota refusal, a revoked key and a rate limit all arrive as HTTP
  429 from the provider, but only one of them is worth retrying. `AI_QUOTA_EXHAUSTED` means someone has
  to act; the message says so instead of telling the user to try again shortly.

**Without a key:** `src/ai/fallback-engine.ts` runs locally. It is deterministic, derives hints from
the file name and any description the user typed, and returns the same schema. Everything it produces
is labelled:

- API: `source: "demo"`, `engineLabel: "Sample heuristic engine — demo data, not a live AI model"`
- UI: a "Demo sample result" panel stating *"This result came from ReWear's sample engine. No live AI
  model was called."*

Both engines go through the same validation, so the rest of the application cannot tell them apart
except by the label it is required to display.

**When a configured provider fails** (out of credit, revoked key, outage) the behaviour is controlled
by `AI_FALLBACK_ON_ERROR` (default `true`): the request still succeeds, but the response is marked
`source: "demo"` and the engine label names the real cause — *"Sample heuristic engine — demo data, not
a live AI model (live model unavailable: The AI provider account has no remaining credit…)"*. The
analyzer shows this under a "Demo sample result" badge; the recommender shows it above its results.
Set the flag to `false` to fail loudly instead.

---

## 13. Image uploads and storage

- `POST /api/uploads/image` accepts JPEG, PNG, WebP or AVIF up to 6 MB (`multer`, memory storage — the
  file is validated before anything is written).
- With all three Cloudinary credentials set, the file is stored there. Otherwise it is written to
  `backend/uploads/<purpose>/<userId>/` on local disk and served from `/uploads`.
- Every upload is recorded in `UploadAsset` **against the user**. Analysis and item creation accept
  only URLs that exist in that table for the current user, so a client cannot point a garment at an
  arbitrary remote image.
- Files are never trusted by MIME type alone; the extension and declared type must both be allowed.

---

## 14. Demo mode

With no `VITE_API_BASE_URL`, the app runs fully offline against a `localStorage` dataset.

- Every service keeps a demo branch with the same signatures as its API branch.
- New demo accounts are provisioned with their own internally consistent sample workspace.
- The interface says so: a demo banner, and explicit copy on any screen whose data is local.
- Demo mode is a *convenience*, not a claim. Nothing in demo mode is presented as a real transaction.

---

## 15. Seed data

`backend/prisma/seed.ts` — idempotent; safe to run repeatedly. It deletes only its own
(`isSeedAccount`) users and `purpose: 'seed'` uploads, so real data is never touched.

```bash
cd backend && npm run seed
```

| Account | Password | Role in the data |
| --- | --- | --- |
| `ayesha@rewear.app` | `rewear123` | Primary demo user: 10 garments, 2 outfits, listings, requests |
| `rahim@rewear.app` | `rewear123` | Counterpart for exchanges and services |
| `maya@rewear.app` | `rewear123` | Second counterpart so the marketplace looks populated |

What it creates: 15 wardrobe items, 9 wear-plan days across 8 items, 2 saved outfits, 5 listings (one
per listing type, including one completed), 4 requests covering pending/accepted/completed/rejected,
2 transactions (one active, one completed), 29 sustainability activities and 5 notifications.

Ayesha therefore lands on a believable dashboard: **47 points, Sprout level, 2 of 6 achievements**,
22 re-wears, 1 repair, 1 donation, and a six-month history with real monthly variation.

`npm run db:reset` drops the database, re-runs migrations and re-seeds — the fastest way back to a
clean demo.

---

## 16. Testing

```bash
cd backend && npm test      # 84 integration tests
npm test                    # 135 frontend tests
```

Backend tests run against a **separate database** (`rewear_test`), prepared by
`prisma migrate deploy` in a Vitest global setup, so they exercise the real schema. Each test creates
its own users, so no suite depends on execution order. Files run sequentially because they share one
database.

| Backend suite | Covers |
| --- | --- |
| `auth.test.ts` (9) | Hashing, duplicate email, validation, uniform login errors, session revoke, password change killing other sessions |
| `wardrobe-analysis.test.ts` (8) | CRUD, cross-user isolation, rejected foreign image URLs, one activity per wear per day, fallback labelling, confirm→item mapping |
| `outfits.test.ts` (7) | Minimum items, **outfits contain only owned items**, forged item ids rejected, de-duplication, audit row, cross-user isolation |
| `marketplace.test.ts` (17) | Type-specific validation, owner-only mutations, inactive listings hidden, pagination/filter/search, duplicate and retry requests, role-limited transitions, transaction creation and completion, exactly one activity per completion |
| `sustainability.test.ts` (9) | Zero-state is zero, **no environmental quantities**, published formula and disclaimer, deterministic scoring, caps, per-user isolation, achievements |
| `notifications.test.ts` (3) | Unread counts, read/read-all, cross-user isolation, notification produced by a real request |
| `uploads.test.ts` (4) | Auth required, origin-relative URLs, wrong type rejected `415`, oversize rejected `413` |
| `google-auth.test.ts` (13) | OAuth start and callback, state and PKCE verification, account linking rules, unverified email refused |
| `google-callback.test.ts` (4) | Callback error paths and the redirect contract |
| `provider-image.test.ts` (5) | Image payload construction for the AI provider |
| `ai-provider-failure.test.ts` (2) | Timeout, provider error, and labelled-fallback behaviour |
| `journey.test.ts` (3) | The whole arc — photo → analysis → item → wear → outfit → listing → request → exchange → dashboard — asserting the exact score (15+2+2+1 = 20), plus the OpenAPI contract and error envelope |

Frontend tests cover the API client (envelope unwrapping, credentials, error mapping, bearer fallback,
asset URL resolution), form validation, and the login page (labels, empty-form blocking, invalid
email, success navigation, server error, password toggle).

Verified during the build: `tsc --noEmit` clean on both apps, `npm run build` clean, and a Playwright
sweep of all 18 routes with zero console errors, zero failed requests and zero broken images.

---

## 17. Honesty rules the UI and API enforce

These are product rules, and they are tested.

1. **No invented environmental numbers.** There is no CO₂, water or waste figure anywhere. A test
   asserts that no quantity with a unit appears in the sustainability payload, while the disclaimer
   that says we do not measure them is required to be present.
2. **No fabricated transactions.** A transaction exists only when a real request was accepted.
3. **No unlabelled AI.** Fallback output is marked `source: "demo"` and displayed as a sample result.
4. **Material is hedged.** "Possibly…" or "not identifiable from the image" — never a confident
   claim about fabric from a photo.
5. **No guessing on bad photos.** The engine returns `Needs Manual Review` and asks for a description
   rather than inventing attributes.
6. **The score is an activity score.** Every score display is accompanied by the disclaimer, and the
   formula is published in the API response.
7. **Demo mode announces itself.** Banner, per-screen copy, and a demo-only explanation on the login
   page.
8. **Nothing is saved without review.** The analyzer requires a confirmation checkbox after the user
   has had the chance to correct every field.

---

## 18. Accessibility and responsive behaviour

- Every form field has a real `<label htmlFor>`; required fields are marked and described.
- Icon-only buttons carry `aria-label` and non-decorative icons are `aria-hidden`.
- Dialogs trap focus and close on `Escape`; toasts are announced politely.
- State is never colour-only: status pills pair colour with text.
- Full keyboard operability for the file upload (drag *or* browse), tables, filters and dialogs.
- Charts have text alternatives in tables and summaries.
- Layouts are mobile-first and tested down to 360 px; long lists paginate rather than shrink.

---

## 19. Design system

The existing visual language was preserved rather than replaced:

| Token | Value |
| --- | --- |
| Forest (primary) | `#285C43` |
| Forest deep | `#183D2D` |
| Mist | `#E6EFE8` |
| Cream | `#FAF8F2` |
| Ink | `#252B28` |
| Muted | `#737B75` |
| Clay (accent) | `#E9A78E` |
| Line | `#E6E8E3` |

Type: **DM Serif Display** for headings, **Inter** for UI. Radii, shadows and the 150–500 ms motion
vocabulary are defined once in `tailwind.config` and used everywhere, so new screens inherit the look
without new CSS.

---

## 20. Deployment notes

### Build and run

```bash
# API
cd backend
npm ci
npx prisma migrate deploy
npm run build && npm start          # dist/src/server.js on $PORT

# Frontend
npm ci
npm run build                       # dist/
```

### Checklist

- [ ] `DATABASE_URL` points at managed PostgreSQL with TLS; run `prisma migrate deploy` (never `migrate dev`) in production.
- [ ] `AUTH_SECRET` is a fresh 32+ byte random value, unique per environment. Rotating it invalidates nothing stored (sessions are hashed tokens), but do revoke sessions if leaked.
- [ ] `NODE_ENV=production` → cookies become `SameSite=None; Secure`, so **serve both apps over HTTPS**.
- [ ] Set `CORS_ORIGIN` to the exact frontend origin(s) and keep `credentials: true`.
- [ ] `VITE_API_BASE_URL` must be set **at build time** (Vite inlines env). Either point it at the API URL, or keep `/api` and reverse-proxy `/api`, `/uploads`, `/seed` from the same origin — the simplest way to keep cookies first-party.
- [ ] Leave `PUBLIC_BASE_URL` empty unless the API is unproxied on another host; set `FRAME_ANCESTORS` for the origins that embed the app.
- [ ] `OPENAI_API_KEY` and Cloudinary credentials are optional: without them the app still works via the labelled fallback and local-disk storage. Configure both before a public demo.
- [ ] Mount `backend/uploads` on persistent storage if using local disk (or configure Cloudinary).
- [ ] Put a real reverse proxy (nginx/Caddy) in front for TLS, gzip/brotli and request limits.
- [ ] Run `npm test` and `npm run typecheck` in CI. `npm run db:reset` must never run against production.

Current integration status is reported by `GET /api/health`, which returns `database`, `ai` and
`storage` modes rather than pretending everything is configured:

```json
{ "status": "ok", "database": "connected", "ai": "demo-fallback", "storage": "local-disk" }
```

---

## 21. Verification performed, and known limitations

### Verified

- Google sign-in: 13 dedicated tests (state/PKCE envelope, tampering, first sign-in, repeat
  sign-in, email linking, avatar preservation, cross-account refusal, password-path guards) plus a
  live smoke test of `/auth/google/start` against a dummy client id.

| Check | Result |
| --- | --- |
| `tsc --noEmit` (frontend + backend) | 0 errors |
| `npm run build` (frontend) | Clean production build |
| OpenAI integration | Key validates (96 models visible); live call reaches the provider, image inlined correctly |
| Backend test suite | 84/84 passing |
| Frontend test suite | 18/18 passing |
| Route sweep (18 routes, Playwright) | 0 console errors, 0 failed requests, 0 broken images |
| Cross-user flow through the UI | Request sent as Maya → accepted as Ayesha → transaction created → completed → ledger and score updated |
| Analyzer through the UI | Upload `201` → analyze `200` → result labelled as demo → confirm + save `201` → item in wardrobe |
| Seed integrity | 15 items, 5 listings, 4 requests, 2 transactions, 29 activities, 5 notifications; Ayesha 47 points / Sprout |

### Known limitations

- **The AI is only as good as its configuration.** Without `OPENAI_API_KEY` the engine is a
  deterministic heuristic over the file name and description — useful for demonstrating the flow, not
  for real garment recognition. It says so on screen.
- **The live model needs a funded provider account.** The integration is complete and verified up to
  the provider call, but an account with no remaining credit returns `429 insufficient_quota`; the app
  then serves the labelled sample engine and names that reason. Add credit (or point
  `OPENAI_API_KEY` at a funded project) and the live model answers with no code change.
- **Repair and donation records** are modelled (`DonationRecord`, `RepairRecord`) but the UI surfaces
  them through the marketplace rather than as separate management screens.
- **Notifications are in-app only.** There is no email or push transport; the notification table and
  inbox are real, delivery beyond the app is not.
- **The score is not a climate metric.** It measures in-app activity by design.
- **No payment processing.** Sales are cash on delivery: the order stores the exact address, the amount to collect, and the two handover steps — dispatched by the seller, received by the buyer. ReWear never handles money and no courier is booked.
- **Single-tenant demo scale.** Rate limits, indexes and pagination are production-shaped, but the
  project has not been load-tested.

---

## Licence

Academic project. Third-party components retain their own licences.
