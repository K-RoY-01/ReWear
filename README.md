# ReWear

[![CI](https://github.com/K-RoY-01/ReWear/actions/workflows/ci.yml/badge.svg)](https://github.com/K-RoY-01/ReWear/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/K-RoY-01/ReWear/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/K-RoY-01/ReWear/actions/workflows/deploy-pages.yml)

Docs: [index](docs/README.md) · [requirements specification](docs/srs/ReWear-SRS.docx) · [testing](docs/TESTING.md) · [weekly updates](docs/weekly/README.md) · [repository guide](docs/GITHUB-SUBMISSION-GUIDE.md) · [project board](https://github.com/users/simanta7/projects/1)

ReWear is a full-stack web app that helps people get more wear out of clothes they already own. You
photograph a garment, confirm what the app thinks it is, and add it to a digital wardrobe. From there
you can ask for outfits built only from things you actually own, put pieces up for exchange, sale,
donation or repair, and watch a sustainability dashboard fill up as you use them.

It is built around SDG 12 (Responsible Consumption and Production), with SDG 13 and SDG 8 as
secondary goals, as a university software engineering project.

One thing shaped the whole product: we did not want to make numbers up. There are no carbon, water or
waste figures anywhere in ReWear, no invented transactions, and no output from the AI that isn't
labelled. That turned into a set of rules we enforce in code and test, listed under
[What the app will not do](#what-the-app-will-not-do).

## Contents

- [What ReWear is](#what-rewear-is)
- [Quick start](#quick-start)
- [Scripts](#scripts)
- [Repository layout](#repository-layout)
- [Tech stack](#tech-stack)
- [Configuration](#configuration)
- [The four features](#the-four-features)
- [Data model](#data-model)
- [API](#api)
- [Authentication and sessions](#authentication-and-sessions)
- [Authorisation rules](#authorisation-rules)
- [The sustainability score](#the-sustainability-score)
- [AI, and what happens without it](#ai-and-what-happens-without-it)
- [Uploads and storage](#uploads-and-storage)
- [Demo mode](#demo-mode)
- [Seed data](#seed-data)
- [Tests](#tests)
- [What the app will not do](#what-the-app-will-not-do)
- [Accessibility](#accessibility)
- [Design](#design)
- [Deployment](#deployment)
- [What we verified, and what is missing](#what-we-verified-and-what-is-missing)

## What ReWear is

Four features, no chatbot:

1. **Clothing analyzer.** Upload a photo, get structured attributes back plus a lifecycle
   recommendation. You can correct every field before saving.
2. **Outfit recommender.** Suggests outfits from garments already in your wardrobe.
3. **Circular marketplace.** List, browse, request, accept, complete, cancel. Four listing types:
   exchange, sale, donation, repair. Sales are cash on delivery, with the two handover steps
   described below.
4. **Sustainability dashboard.** Activity ledger, a score with its formula published, achievements,
   and a six-month history built from real rows.

Quick facts:

| | |
| --- | --- |
| Frontend | React 18 + TypeScript + Vite single-page app, 28 screens |
| Backend | Node 20 + Express + Prisma + PostgreSQL REST API |
| Auth | Opaque session tokens in an httpOnly cookie (or Bearer), bcrypt password hashing |
| AI | OpenAI vision when configured, otherwise a labelled local heuristic engine |
| Tests | 101 backend integration tests, 135 frontend unit and component tests |

### Screenshots

All of these are taken from the running app against the seeded PostgreSQL database, not from a
mockup.

| | |
| --- | --- |
| ![Landing](docs/screenshots/01-landing-hero.png) | ![Dashboard](docs/screenshots/05-dashboard-overview.png) |
| Landing page | Dashboard: 10 items, 47 points, Sprout |
| ![Analyzer result](docs/screenshots/08-analyzer-result.png) | ![Sustainability](docs/screenshots/14-sustainability.png) |
| Analyzer result, labelled sample, hedged material | Sustainability, derived counts, published rules |
| ![Marketplace](docs/screenshots/10-marketplace.png) | ![Listing detail](docs/screenshots/11-listing-detail.png) |
| Marketplace | Listing detail and its request flow |

## Quick start

If you are setting this up on a fresh machine, read [`docs/RUNNING-LOCALLY.md`](docs/RUNNING-LOCALLY.md)
instead. It covers prerequisites, creating the database, the optional AI and Google configuration, and
a troubleshooting table, in order.

Everything local, both apps:

```bash
# 1. API
cd backend
cp .env.example .env          # then set DATABASE_URL and AUTH_SECRET
npm install
npx prisma migrate deploy     # or npm run prisma:migrate while you are working on the schema
npm run seed                  # optional, but you want it for the demo
npm run dev                   # http://localhost:5000

# 2. Frontend, in a second terminal
cd ..
npm install
echo "VITE_API_BASE_URL=/api" > .env.local
npm run dev                   # http://localhost:5173
```

Sign in as `ayesha@rewear.app` with password `rewear123`. There is more seed data below.

Pointing `VITE_API_BASE_URL` at `/api` means the browser talks to Vite, and Vite proxies `/api`,
`/uploads` and `/seed` through to the API on port 5000. The session cookie stays same-origin, so there
is no CORS to configure, and it also works inside a hosted preview pane where `localhost:5000` is not
reachable from the machine viewing it. More in [Configuration](#configuration).

Frontend only, no backend:

```bash
npm install
npm run dev        # with VITE_API_BASE_URL unset, this is demo mode
```

Demo mode runs the whole product against a seeded dataset in `localStorage`. Every screen works,
including the analyzer and the marketplace state machine, and nothing leaves the browser. Where it
matters, the UI says so: a demo banner on the dashboard, and badges on seeded notifications and
transactions. Seeded garments and listings are still unbadged, which is issue #24.

## Scripts

Frontend:

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on `0.0.0.0:5173`, so it works behind the preview proxy |
| `npm run build` | Type-check, then a production build into `dist/` |
| `npm run preview` | Serves the production build on `:4173` |
| `npm run typecheck` | TypeScript only, no output |
| `npm test` | Vitest with jsdom |
| `npm run test:coverage` | Coverage report |

Backend:

| Script | What it does |
| --- | --- |
| `npm run dev` | `tsx watch` on `0.0.0.0:5000` |
| `npm run build` | `tsc` into `dist/src/server.js` |
| `npm start` | Runs the compiled server |
| `npm run prisma:migrate` | `prisma migrate dev` |
| `npm run seed` | Idempotent demo seed |
| `npm run db:reset` | Drops, re-migrates and re-seeds the local database |
| `npm test` | Vitest with Supertest, against a separate test database |
| `npm run typecheck` | `tsc --noEmit` |

## Repository layout

```
.
├── src/                        # React app
│   ├── app/                    # router, route guards, providers
│   ├── components/             # shared components: forms, layout, common
│   ├── contexts/               # Auth, Toast, DemoMode
│   ├── features/               # one folder per feature, 12 of them
│   │   ├── auth/  dashboard/  wardrobe/  clothing-analysis/
│   │   ├── outfit-recommender/  marketplace/  requests/  transactions/
│   │   └── sustainability/  notifications/  profile/  landing/
│   ├── lib/                    # api client, images, validation, utils
│   ├── services/               # one service per feature, plus demo/ and http/
│   └── types/  constants/  mocks/
├── tests/                      # frontend unit and component tests
└── backend/
    ├── prisma/                 # schema (18 models, 24 enums), migrations, seed
    ├── public/seed/            # seeded imagery, served at /seed/*
    ├── uploads/                # local disk storage when Cloudinary is not configured
    ├── src/
    │   ├── config/             # env schema, Prisma client
    │   ├── routes/  controllers/  services/  repositories/
    │   ├── middleware/         # auth, errors, rate limits, validation
    │   ├── validators/         # Zod request schemas
    │   ├── ai/                 # prompts, output schemas, fallback engine
    │   ├── integrations/       # OpenAI and Cloudinary clients
    │   └── openapi.ts
    └── tests/                  # 16 integration suites
```

Every service has two branches with identical signatures: one over `localStorage`, one over the REST
API. Screens never know which is active.

## Tech stack

**Frontend:** React 18.3, TypeScript 5.6, Vite 6, Tailwind CSS 3.4, TanStack Query 5, React Router 6,
react-hook-form 7 with Zod 3, Recharts 2, Lucide icons. Tests run on Vitest 4 with Testing Library and
jsdom.

**Backend:** Node 20, Express 4, TypeScript 5.6, Prisma 5.22 on PostgreSQL 17, Zod validation, Pino
for logs, Helmet, express-rate-limit, Multer, bcryptjs, plus the `openai` and `cloudinary` SDKs. Tests
run on Vitest 2 with Supertest 7.

We chose Postgres because the domain is genuinely relational: items point at analyses, outfits point
at items, listings produce requests, requests produce transactions, and all of it feeds an activity
ledger. Foreign keys and unique constraints hold invariants that would otherwise be application code.

## Configuration

### Frontend (`.env.local`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | empty | Empty means demo mode. `/api` means same-origin through the Vite proxy, which is what we recommend. A full URL means a direct API. |
| `VITE_CLOUDINARY_CLOUD_NAME` | empty | Optional unsigned direct uploads, demo mode only |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | empty | Needs the cloud name set too |
| `VITE_AUTH_TRANSPORT` | `cookie` | Set to `bearer` only if the API is set the same way |

`VITE_PROXY_TARGET` is optional and dev-only. It overrides where the Vite proxy points, default
`http://127.0.0.1:5000`.

### Backend (`backend/.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `NODE_ENV` | `development` | |
| `PORT` | `5000` | |
| `DATABASE_URL` | none | Required. PostgreSQL connection string. |
| `AUTH_SECRET` | none | Required. A long random string, 32 characters or more. |
| `AUTH_TRANSPORT` | `cookie` | `cookie` for httpOnly, or `bearer` |
| `SESSION_TTL_HOURS` | `168` | Session lifetime, seven days |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated allow-list |
| `PUBLIC_BASE_URL` | empty | Leave it empty. Asset URLs stay origin-relative and the client resolves them, which is what makes the dev proxy work. Set it only when the API is on another host and is not proxied. |
| `FRONTEND_DIST` | auto | Path to the built SPA. If it exists, one origin serves both the app and the API. |
| `FRAME_ANCESTORS` | `'self' http://localhost:5173 … https://*.e2b.app` | CSP `frame-ancestors` for HTML routes |
| `OPENAI_API_KEY` | empty | Empty means the labelled fallback engine |
| `OPENAI_MODEL` | `gpt-4o-mini` | Any vision-capable chat model |
| `OPENAI_TIMEOUT_MS` | `45000` | Per-request timeout |
| `AI_FALLBACK_ON_ERROR` | `true` | With a key configured, serve the labelled sample engine when the provider refuses. Set to `false` to fail loudly instead. |
| `CLOUDINARY_CLOUD_NAME`, `_API_KEY`, `_API_SECRET` | empty | All three set means Cloudinary, otherwise local disk |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty | Both set means "Continue with Google" appears. Empty means password-only sign-in. |
| `GOOGLE_REDIRECT_URI` | derived | Override only when the request host is not the registered callback |
| `UPLOAD_MAX_MB` | `6` | |
| `RATE_LIMIT_WINDOW_MINUTES` | `15` | |
| `RATE_LIMIT_MAX` | `600` | Whole-API requests per window |
| `AUTH_RATE_LIMIT_MAX` | `20` | Credential attempts per window |
| `AI_RATE_LIMIT_MAX` | `20` | AI calls per user per window |
| `SEED_EMAIL`, `SEED_PASSWORD` | `ayesha@rewear.app`, `rewear123` | Primary demo account |

`src/config/env.ts` validates all of this with Zod at boot. A bad value stops the server rather than
starting it half-configured.

### Serving both from one origin

If `dist/` exists, or `FRONTEND_DIST` points at it, the API serves the built frontend as well: `/`
returns the app, deep links fall back to `index.html`, and `/api`, `/uploads` and `/seed` keep working.
That is how `http://localhost:5000` runs the entire product on one port, and it is the deployment shape
we recommend in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md), because cookies stay first-party and asset
URLs stay relative.

HTML gets its own CSP (`default-src 'self'`, scripts from `'self'`, `frame-ancestors` from
`FRAME_ANCESTORS`). JSON responses keep the stricter API policy. Hashed assets are cached for a year;
`index.html` never is.

### Asset URLs

Uploads and seed images come back as origin-relative paths, `/uploads/...` and `/seed/...`. The
client's `resolveAssetUrl()` either leaves them relative, when it is talking through the same-origin
proxy, or prefixes the API origin when the API lives elsewhere. That is why one build works locally,
behind the preview proxy, and against a separate API host without being rebuilt.

## The four features

### Clothing analyzer

Routes: `/app/analyzer`, then `/app/analyzer/result`.

The photo goes up through the API, which records an `UploadAsset` for that user.
`POST /api/ai/analyze-clothing` checks the URL against that user's uploads, then runs either the
OpenAI vision model or the labelled fallback. The reply is parsed by a Zod schema before it reaches
any business logic, so a malformed model response becomes a clean `AI_INVALID_RESPONSE` error instead
of a corrupted record. You review every field, correct anything that is wrong, tick a confirmation
box, and only then can save. Saving writes the wardrobe item and the analysis history in one
transaction.

Material is always hedged, as in "Possibly a wool or acrylic knit", never stated as fact. When the
engine cannot read a photo it says so and asks for a manual description rather than guessing.

### Outfit recommender

Routes: `/app/outfits` and `/app/saved-outfits`.

Preferences (occasion, style, weather, colour, comfort priority, "use underused items", items to
avoid) go to `POST /api/ai/recommend-outfits`. The response is validated so that every item id in
every outfit belongs to the person asking. Forged ids are rejected, and the request is written to
`OutfitRecommendation` as an audit row. Saving de-duplicates identical combinations and links exactly
the items that were used.

One garment per body slot. A recommendation is a set of pieces worn together, so two pairs of trousers
in one look is a mistake rather than a bigger outfit. The rule lives in `src/lib/outfit-slots.ts`,
mirrored on the server in `backend/src/ai/outfit-slots.ts`: top (`Tops`/`Shirts`), bottom
(`Trousers`), outer layer (`Jackets`), `Shoes`, `Bags`, `Accessories` and `Others` each hold at most
one garment, and a `Dresses` item replaces both top and bottom at once. It is enforced four times over:
the demo heuristics refuse to add a second piece to a taken slot, the response validator repairs a
model answer by dropping the duplicate instead of throwing the whole look away, the server does the
same check before writing the audit row, and the swap picker only offers garments that fit the slot
being replaced. A garment the user picked or previewed always wins its slot, so the repair can never
remove the piece they pointed at.

Garments that are not in the wardrobe yet: analysing something does not add it, so the result page
offers "Preview outfits with this item", which opens the recommender with `?preview=1`. The garment
travels as `OutfitPreferences.extraItems`, at most three of them, under ids prefixed `pending:`, joins
the candidate pool for that one request, and is forced into every outfit returned. It is never written
to the wardrobe, and an outfit containing it cannot be saved until the garment is saved for real.
Both `save()` and the API refuse, with an explanation.

### Circular marketplace

Routes: `/app/marketplace`, `/app/listings`, `/app/marketplace/:id`.

Four listing types, each with its own validation: exchange needs an exchange preference, sale needs a
price, repair and upcycling need a service type, donation needs neither. The state machine is enforced
server-side:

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

Completion is deliberately awkward. You cannot mark a request complete directly; it has to happen
through the transaction, so the ledger and the listing status can never disagree.

Sales are cash on delivery. The buyer enters an exact delivery address and the order reserves the
listing, the seller marks it dispatched, the buyer confirms receipt, and only that second step records
the cash collected and moves the garment. A buyer who declines returns it and the listing goes back
up. ReWear never takes a payment. Two rules we added after walking the deployed demo: a sale cannot be
closed by either side alone (issue #25), and an exchange cannot complete unless both people are
actually giving something (issue #29). The second one was the more embarrassing of the two, since an
exchange that completed with nothing offered emptied one wardrobe and filled the other.

Browsing filters by location as you type, and a partial area name is enough. Known cities appear as
suggestions.

### Sustainability dashboard

Route: `/app/sustainability`.

Counts come from the `SustainabilityActivity` ledger, written by the features themselves (a wear, a
completed exchange, a saved outfit, a confirmed analysis) and by manual logging. Score, level,
achievements, six-month history and wardrobe usage are all computed from those rows. See
[The sustainability score](#the-sustainability-score).

## Data model

18 models and 24 enums in `backend/prisma/schema.prisma`.

| Models | What they hold |
| --- | --- |
| `User`, `AuthSession`, `PasswordResetToken` | Accounts, revocable sessions, the reset flow |
| `ClothingItem`, `ClothingAnalysis`, `WearEvent` | The wardrobe, analysis history, the wear log |
| `SavedOutfit`, `OutfitItem`, `OutfitRecommendation` | Outfits, their items, the recommender audit trail |
| `MarketplaceListing`, `MarketplaceRequest`, `CircularTransaction` | The marketplace |
| `DonationRecord`, `RepairRecord` | Type-specific detail for donation and repair |
| `SustainabilityActivity`, `SustainabilityScoreSnapshot` | Activity ledger, monthly score snapshots |
| `AppNotification`, `UploadAsset` | In-app notifications, proof of upload ownership |

Constraints the database enforces, not just the code:

- `WearEvent` is unique per `(userId, itemId, wornOn)`, so one wear per garment per day.
- `OutfitItem` is unique per `(outfitId, clothingItemId)`.
- `SavedOutfit` de-duplicates identical item combinations per user.
- `SustainabilityActivity` has a `dedupeKey`, so an action cannot be counted twice.
- Listings and requests have on-delete rules that preserve transaction history.

## API

Base path `/api`. Interactive docs at `/api/docs`, machine-readable OpenAPI at
`/api/docs/openapi.json`.

| Area | Endpoints |
| --- | --- |
| Health | `GET /api`, `GET /api/health` |
| Auth | `POST /api/auth/register`, `login`, `logout`, `forgot-password`, `reset-password`, `change-password`; `GET /api/auth/me` |
| Users | `GET` and `PATCH /api/users/me`, `/preferences`, `/notifications` |
| Wardrobe | `GET` and `POST /api/wardrobe`, `GET /api/wardrobe/counts`, `GET`/`PATCH`/`DELETE /api/wardrobe/:id`, `POST /api/wardrobe/:id/wear`, `GET /api/wardrobe/:id/analysis` |
| AI | `POST /api/ai/analyze-clothing`, `POST /api/ai/analyze-clothing/confirm`, `POST /api/ai/recommend-outfits` |
| Outfits | `GET` and `POST /api/outfits`, `GET`/`DELETE /api/outfits/:id`, `GET /api/outfits/recommendations` |
| Marketplace | `GET /api/marketplace/listings` (public, paginated, filterable), `GET /api/marketplace/listings/:id`, `GET /api/marketplace/listings/mine`, `POST`, `PATCH`, `PATCH …/status`, `DELETE`, `GET /api/marketplace/locations` |
| Requests | `GET /api/requests` (returns `{sent, received}`), `POST /api/requests`, `GET /api/requests/:id`, `PATCH /api/requests/:id/status`, `POST /api/requests/:id/cancel` |
| Transactions | `GET /api/transactions`, `GET /api/transactions/:id`, `PATCH /api/transactions/:id/status` |
| Deliveries | `POST /api/marketplace/listings/:id/purchase` with the address in the body, `GET /api/deliveries`, `GET /api/deliveries/summary`, `POST /api/deliveries` |
| Sustainability | `GET /api/sustainability/summary`, `/activities`, `/monthly`, `/activity-breakdown`, `/score`, `POST /api/sustainability/activities`, `POST /api/sustainability/score/snapshot` |
| Notifications | `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/read-all`, `PATCH`/`DELETE /api/notifications/:id`, `PATCH /api/notifications/:id/read` |
| Uploads | `POST /api/uploads/image`, `DELETE /api/uploads/image` |

Every response uses the same envelope:

```json
{ "success": true,  "data": { } }
{ "success": false, "code": "CONFLICT", "message": "…", "details": [] }
```

Paginated collections put `{ items, pagination }` inside `data`. The envelope and the pagination shape
are unwrapped once, in `src/lib/api-client.ts`, rather than at every call site.

## Authentication and sessions

Passwords are hashed with bcryptjs at cost 12. The hash never leaves the server: no endpoint returns
it, and it is excluded from every serializer.

Login issues an opaque 48-byte random token, and only its SHA-256 hash is stored in `AuthSession`, so
a leaked database does not hand out live sessions. Transport is an httpOnly `SameSite=Lax` cookie
named `rewear_session` in development, `SameSite=None; Secure` in production, or an
`Authorization: Bearer` header when `AUTH_TRANSPORT=bearer`.

Sessions last seven days, are revoked on logout, and every other session is revoked when the password
changes. Login failures return one identical message whether the email is unknown or the password is
wrong, so the endpoint cannot be used to enumerate accounts. Credential endpoints have their own rate
limit, separate from the rest of the API.

### Google sign-in, optional

`GET /api/auth/google/start` begins an OAuth 2.0 authorisation-code flow with PKCE. The callback
finishes by issuing the same opaque session cookie the password flow uses, so nothing downstream
(session resolution, route guards, `me`, logout) knows or cares which method was used.

The details that make this safe:

- **State** round-trips in a short-lived httpOnly cookie and is HMAC-signed with `AUTH_SECRET`. A
  callback whose state does not match is refused, which is what stops login-CSRF: an attacker
  completing a flow the victim never started.
- **The PKCE verifier never leaves the server**, so an intercepted authorisation code is useless on
  its own.
- **`email_verified` is checked explicitly** rather than assumed.
- **`prompt=select_account`** always shows the account chooser, so a shared laptop does not quietly
  sign the next person in as the last one.

Account rules: the first Google sign-in creates an account with `passwordHash = NULL`. A Google
address that matches an existing account is linked to it, since Google has already proven control of
the address; linking is additive and the existing password keeps working. An account already linked to
a different Google id is refused rather than silently re-pointed. A Google-only account cannot use the
password form: login says so by name instead of reporting a wrong password, and a password change is
refused with an explanation.

Without both credentials the feature is inert. `/api/auth/providers` reports `google: false`, the
button does not render, and `/auth/google/start` returns 404.

## Authorisation rules

Ownership is never taken from the client. The rules live in the service layer, and each one has a test.

| Situation | Response |
| --- | --- |
| Another user's wardrobe item | `404` on read, update, delete |
| Another user's outfit | `404` on read, delete |
| Another user's notification | `404` on read, delete |
| Another user's request | `403` on read |
| Another user's transaction | `403` on read and on status change |
| Editing a listing you do not own | `403`, distinct from 404 because the listing is public |
| Requesting your own listing | `400` |
| Accepting or declining | Owner only |
| Cancelling a request | Requester only |
| A second open request on the same listing | `409` |
| Accepting twice | `409` |
| Completing a request directly | `400`, completion goes through the transaction |
| Deleting a listing that has transaction history | `409`, deactivate it instead |
| An image URL this user did not upload | `400`, checked against `UploadAsset` before analysis or save |

`GET /api/marketplace/listings` and `/listings/:id` are readable without a session, but inactive
listings are hidden from anyone who is not the owner. Every mutation needs a session.

## The sustainability score

The formula is published to the client, so the dashboard can explain itself:
`GET /api/sustainability/score` returns `rules`, `breakdown`, `calculationVersion` and a `disclaimer`.

| Action | Points | Cap |
| --- | --- | --- |
| Clothing repaired | 12 | 48 |
| Exchange completed | 15 | 45 |
| Clothing donated | 10 | 30 |
| Clothing upcycled | 14 | 28 |
| Resale completed | 8 | 24 |
| Clothing recycled | 6 | 18 |
| Re-wear logged | 2 | 20 |
| Outfit saved | 2 | 10 |
| Clothing analysed | 1 | 5 |

`SCORE_MAX` is 222. The caps exist so that one repeated action cannot be farmed into a high score.
Levels are Seedling from 0, Sprout at 40, Cultivator at 90, Steward at 150 and Guardian at 200.

The computation is deterministic and pure, same ledger in, same score out, and it is unit-tested
including the caps. `calculationVersion` is stored next to each snapshot so old scores stay
interpretable if the formula ever changes.

The score measures activity, not environmental impact. The API returns this text verbatim with every
score:

> This is an application activity score based on actions you completed in ReWear. It is not an
> official sustainability rating, and it does not measure carbon, water or waste.

## AI, and what happens without it

Unconfigured external services still get a real integration plus a clearly labelled local fallback.
That is brief rule 25, and it is implemented twice here, once per integration.

**With `OPENAI_API_KEY` set:** the `openai` SDK, `response_format: json_object`, a 45-second timeout,
and the model named by `OPENAI_MODEL`. Output is parsed by `clothingAnalysisSchema` or
`outfitResponseSchema` before anything uses it, and invalid output becomes `AI_INVALID_RESPONSE`.

Any OpenAI-compatible provider works. Set `OPENAI_BASE_URL` and the same client will talk to Groq,
OpenRouter, Gemini's compatibility layer or a local Ollama, with no code change and no paid account.
Put the provider's key in `OPENAI_API_KEY`.

```ini
# Groq, free tier
OPENAI_BASE_URL=https://api.groq.com/openai/v1
OPENAI_MODEL=llama-4-scout-17b-16e-instruct
```

Two practical details. Self-hosted images are inlined: the provider cannot fetch
`http://localhost:5000/uploads/...`, so anything we store is read from disk and sent as a base64 data
URL (`integrations/image-source.ts`), and only genuinely public URLs are passed through. Without that,
every live call failed with a vague "could not read that image". Failures are also distinguished: a
quota refusal, a revoked key and a rate limit all arrive as HTTP 429, but only one of them is worth
retrying. `AI_QUOTA_EXHAUSTED` says somebody has to act, instead of telling the user to try again
shortly.

**Without a key:** `src/ai/fallback-engine.ts` runs locally. It is deterministic, derives hints from
the file name and any description the user typed, and returns the same schema. All of it is labelled:
the API sets `source: "demo"` and `engineLabel: "Sample heuristic engine — demo data, not a live AI
model"`, and the UI shows a "Demo sample result" panel saying that no live model was called. Both
engines go through the same validation, so nothing else in the application can tell them apart except
by the label it has to display.

**When a configured provider fails** (no credit, revoked key, outage), `AI_FALLBACK_ON_ERROR` decides.
At its default of `true` the request still succeeds, but the response is marked `source: "demo"` and
the label names the real cause: "Sample heuristic engine — demo data, not a live AI model (live model
unavailable: The AI provider account has no remaining credit…)". Set it to `false` if you would rather
fail loudly.

## Uploads and storage

`POST /api/uploads/image` takes JPEG, PNG, WebP or AVIF up to 6 MB. Multer holds it in memory, so the
file is validated before anything is written. With all three Cloudinary credentials set it goes there;
otherwise it is written to `backend/uploads/<purpose>/<userId>/` and served from `/uploads`.

Every upload is recorded in `UploadAsset` against the user. Analysis and item creation accept only
URLs that exist in that table for the current user, so a client cannot point a garment at some
arbitrary remote image. Files are never trusted by MIME type alone: the extension and the declared
type must both be allowed.

## Demo mode

With no `VITE_API_BASE_URL`, the app runs entirely offline against a `localStorage` dataset. Every
service keeps a demo branch with the same signatures as its API branch, and new demo accounts get
their own internally consistent sample workspace. The interface says where the data comes from: a demo
banner, and explicit copy on any screen whose data is local.

Demo mode is a convenience, not a claim. Nothing in it is presented as a real transaction.

## Seed data

`backend/prisma/seed.ts` is idempotent and safe to run repeatedly. It deletes only its own users
(`isSeedAccount`) and its own uploads (`purpose: 'seed'`), so real data is never touched.

```bash
cd backend && npm run seed
```

| Account | Password | Place in the data |
| --- | --- | --- |
| `ayesha@rewear.app` | `rewear123` | Primary demo user: 10 garments, 2 outfits, listings, requests |
| `rahim@rewear.app` | `rewear123` | Counterpart for exchanges and repair services |
| `maya@rewear.app` | `rewear123` | A second counterpart, so the marketplace looks lived in |

It creates 15 wardrobe items, 9 wear-plan days across 8 items, 2 saved outfits, 5 listings (one per
type, including one completed), 4 requests covering pending, accepted, completed and rejected, 2
transactions, 29 sustainability activities and 5 notifications.

So Ayesha opens on a believable dashboard: 47 points at Sprout, 2 of 6 achievements, 22 re-wears, 1
repair, 1 donation, and a six-month history with real monthly variation.

`npm run db:reset` drops the database, re-runs migrations and re-seeds. It is the fastest way back to a
clean demo.

## Tests

```bash
cd backend && npm test      # 101 tests, 16 suites
npm test                    # 135 tests, 28 files, from the repo root
```

Backend tests run against a separate database, `rewear_test`, prepared by `prisma migrate deploy` in a
Vitest global setup, so they exercise the real schema. Each test creates its own users, so no suite
depends on execution order, and files run one at a time because they share the database.

What the backend suites cover:

| Suite | Covers |
| --- | --- |
| `auth` | Hashing, a duplicate email, validation, identical login errors, session revocation, a password change killing other sessions |
| `wardrobe-analysis` | CRUD, cross-user isolation, rejected foreign image URLs, one activity per wear per day, fallback labelling, confirm-to-item mapping |
| `outfits` | Minimum items, outfits containing only owned items, forged ids rejected, de-duplication, the audit row, cross-user isolation |
| `marketplace` | Type-specific validation, owner-only mutations, hidden inactive listings, pagination, filter and search, duplicate and retried requests, role-limited transitions, transaction creation and completion, exactly one activity per completion |
| `transaction-handover` | A sale and a donation both hand the garment over, and a declined order returns it |
| `sale-two-party-handover` | A sale needs both sides: dispatch by the seller, confirmation by the buyer |
| `departed-garment-guards` | An exchange cannot complete with one side empty, and a sold, swapped, donated or recycled garment cannot be worn or re-listed |
| `sustainability` | A zero state is actually zero, no environmental quantities, the published formula and disclaimer, deterministic scoring, caps, per-user isolation, achievements |
| `notifications` | Unread counts, read and read-all, cross-user isolation, a notification produced by a real request |
| `uploads` | Auth required, origin-relative URLs, wrong type gets `415`, oversize gets `413` |
| `google-auth` | OAuth start and callback, state and PKCE verification, account linking rules, unverified email refused |
| `google-callback` | Callback error paths and the redirect contract |
| `provider-image` | Image payload construction for the AI provider |
| `ai-provider-failure` | Timeouts, provider errors, labelled fallback behaviour |
| `journey` | The whole arc in one test file: photo, analysis, item, wear, outfit, listing, request, exchange, dashboard, asserting the exact score of 20, plus the OpenAPI contract and the error envelope |

Frontend tests cover the API client (envelope unwrapping, credentials, error mapping, the bearer
fallback, asset URL resolution), form validation, the login page, the marketplace currency and
location filters, the outfit slot rules, the handover lifecycles and the departed-garment guards.

Alongside the suites, `tsc --noEmit` is clean on both apps, `npm run build` is clean, and a Playwright
sweep of the app's routes found no console errors, no failed requests and no broken images.

Coverage lives in [`docs/TESTING.md`](docs/TESTING.md), which numbers every file.

## What the app will not do

These are product rules. They are also tested, which is the point.

1. **It will not invent environmental numbers.** No CO₂, water or waste figure appears anywhere. A test
   asserts that no quantity with a unit shows up in the sustainability payload, while the disclaimer
   saying we do not measure them has to be present.
2. **It will not fabricate a transaction.** One exists only when a real request was accepted, and it
   completes only after both people have done their part.
3. **It will not show unlabelled AI.** Fallback output is marked `source: "demo"` and displayed as a
   sample result.
4. **It will not state a material as fact.** "Possibly…" or "not identifiable from the image", never a
   confident claim about fabric from a photo.
5. **It will not guess from a bad photo.** The engine returns `Needs Manual Review` and asks for a
   description instead of inventing attributes.
6. **It will not present the score as a climate metric.** Every score is shown with the disclaimer, and
   the formula comes back in the API response.
7. **It will not pretend demo mode is real.** Banner, per-screen copy, and an explanation on the login
   page.
8. **It will not save anything without review.** The analyzer requires a confirmation tick after you
   have had the chance to correct every field.

## Accessibility

- Every form field has a real `<label htmlFor>`, and required fields are marked and described.
- Icon-only buttons carry `aria-label`, and decorative icons are `aria-hidden`.
- Dialogs trap focus and close on `Escape`. Toasts are announced politely.
- Nothing is colour-only: status pills pair colour with text.
- The file upload works with drag or browse, and tables, filters and dialogs are fully keyboard
  operable.
- Charts have text alternatives in tables and summaries.
- Layouts are mobile-first and checked down to 360 px. Long lists paginate rather than shrink.

## Design

We kept the existing visual language rather than replacing it.

| Token | Value |
| --- | --- |
| Forest, primary | `#285C43` |
| Forest deep | `#183D2D` |
| Mist | `#E6EFE8` |
| Cream | `#FAF8F2` |
| Ink | `#252B28` |
| Muted | `#737B75` |
| Clay, accent | `#E9A78E` |
| Line | `#E6E8E3` |

DM Serif Display for headings, Inter for the interface. Radii, shadows and the 150 to 500 ms motion
vocabulary are defined once in `tailwind.config`, so new screens inherit the look without new CSS.

## Deployment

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

Before you point this at real users:

- [ ] `DATABASE_URL` points at managed PostgreSQL with TLS, and you ran `prisma migrate deploy`, never
      `migrate dev`.
- [ ] `AUTH_SECRET` is a fresh random value of 32 bytes or more, unique per environment.
- [ ] `NODE_ENV=production`, which makes cookies `SameSite=None; Secure`, so serve both apps over HTTPS.
- [ ] `CORS_ORIGIN` lists the exact frontend origin or origins, with `credentials: true`.
- [ ] `VITE_API_BASE_URL` is set at build time, since Vite inlines env. Either point it at the API, or
      keep `/api` and reverse-proxy `/api`, `/uploads` and `/seed` from the same origin, which is the
      simplest way to keep cookies first-party.
- [ ] `PUBLIC_BASE_URL` stays empty unless the API is unproxied on another host, and `FRAME_ANCESTORS`
      names the origins that embed the app.
- [ ] `OPENAI_API_KEY` and Cloudinary are optional, but configure both before a public demo.
- [ ] `backend/uploads` is on persistent storage if you are using local disk.
- [ ] A real reverse proxy (nginx or Caddy) is in front, for TLS, compression and request limits.
- [ ] CI runs `npm test` and `npm run typecheck`. `npm run db:reset` never runs against production.

`GET /api/health` reports what is actually configured rather than pretending everything is:

```json
{ "status": "ok", "database": "connected", "ai": "demo-fallback", "storage": "local-disk" }
```

## What we verified, and what is missing

| Check | Result |
| --- | --- |
| `tsc --noEmit`, frontend and backend | 0 errors |
| `npm run build`, frontend | Clean production build |
| Backend suite | 101 tests passing |
| Frontend suite | 135 tests passing |
| Route sweep with Playwright | No console errors, no failed requests, no broken images |
| Google sign-in | 13 dedicated tests covering state and PKCE, tampering, first sign-in, repeat sign-in, email linking, avatar preservation, cross-account refusal and the password-path guards, plus a live smoke test of `/auth/google/start` with a dummy client id |
| OpenAI integration | The key validates and a live call reaches the provider with the image inlined correctly |
| Cross-user flow through the UI | Request sent as Maya, accepted as Ayesha, transaction created, completed, ledger and score both updated |
| Analyzer through the UI | Upload `201`, analyze `200`, result labelled as demo, confirm and save `201`, item in the wardrobe |
| Seed integrity | 15 items, 5 listings, 4 requests, 2 transactions, 29 activities, 5 notifications, Ayesha on 47 points at Sprout |

Known limitations, in order of how often they come up:

- **The AI is only as good as its configuration.** Without a key it is a deterministic heuristic over
  the file name and description: fine for demonstrating the flow, useless for real garment
  recognition. It says so on screen.
- **The live model needs a funded account.** The integration is complete and verified up to the
  provider call, but an account out of credit returns `429 insufficient_quota`, and the app then serves
  the labelled sample engine and names that as the reason. Add credit, or point `OPENAI_API_KEY` at a
  funded project, and the live model answers with no code change.
- **Repair is a one-sided job today.** A repair request can be accepted and completed by the person
  doing the work, with nothing required from the owner whose garment it is. It should mirror the sale's
  two-party handover. Recorded as issue #32, after the showcase.
- **Seeded garments and listings carry no visible demo badge**, though seeded notifications and
  transactions do. Issue #24.
- **Nothing times out an order stuck in dispatched.** If a buyer never confirms receipt, it stays
  there until somebody acts.
- **Repair and donation records** are modelled (`DonationRecord`, `RepairRecord`) but surfaced through
  the marketplace rather than as separate management screens.
- **Notifications are in-app only.** No email or push transport. The table and inbox are real; delivery
  beyond the app is not.
- **The score is not a climate metric.** It measures in-app activity, by design.
- **No payment processing.** Sales are cash on delivery: the order stores the address, the amount to
  collect, and the two handover steps. ReWear never handles money and no courier is booked.
- **Single-tenant demo scale.** Rate limits, indexes and pagination are production-shaped, but this has
  not been load-tested.

## Licence

Academic project. Third-party components keep their own licences.
