# ReWear — AI-Powered Circular Fashion Platform

A complete, production-quality frontend for **ReWear**, a circular fashion platform that helps people
get more wear out of the clothes they already own: an AI-assisted clothing lifecycle analyzer, an
AI-assisted sustainable outfit recommender, a circular marketplace (exchange / donation / resale /
repair), and a transparent sustainability dashboard.

Built as a university software engineering project around **SDG 12** (Responsible Consumption and
Production, primary), **SDG 13** (Climate Action) and **SDG 8** (Decent Work and Economic Growth).

![Landing page](docs/screenshots/01-landing-hero.png)

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server (bound to `0.0.0.0` so it works behind the preview proxy) |
| `npm run build` | Type-check (`tsc -b`) + production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | TypeScript only, no emit |

**No backend is required to explore the app.** With no `VITE_API_BASE_URL` configured the app runs in
**demo mode**: a seeded sample database persisted in `localStorage`.

On the login screen choose **“Continue with the demo account”**, or register — every new demo account
is provisioned with its own internally-consistent sample workspace.

---

## Tech stack

| Concern | Choice |
| --- | --- |
| Framework | React 18 + TypeScript (strict) + Vite 6 |
| Styling | Tailwind CSS 3 with a custom design token layer |
| Routing | React Router 6 (`createBrowserRouter`, lazy routes) |
| Server state | TanStack Query 5 (one query-key registry) |
| Shared app state | React Context (`Auth`, `DemoMode`, `Toast`) |
| Forms | React Hook Form + Zod (`@hookform/resolvers`) |
| Icons | Lucide React |
| Charts | Recharts |
| Fonts | DM Serif Display + Inter, bundled via `@fontsource` (no CDN dependency) |

---

## Configuration

Copy `.env.example` → `.env`:

```bash
# Leave empty for demo mode, or point at the Express backend
VITE_API_BASE_URL=

# Optional Cloudinary unsigned upload (else images stay local data URLs)
VITE_CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_UPLOAD_PRESET=

# auto | api | demo
VITE_APP_MODE=auto
```

`src/constants/config.ts` is the only file that reads `import.meta.env`. No provider keys, database
credentials or AI secrets exist anywhere in the frontend — the AI features call secure backend
endpoints only.

---

## Architecture

```
src/
├── app/                    # AppProviders, router, route guards
├── assets/                 # bundled fashion imagery (WebP) + image registry
├── components/
│   ├── common/             # Button, Badge, Card, Modal, ConfirmDialog, DropdownMenu,
│   │                       # Tabs, Tooltip, Avatar, SafeImage, States (empty/error/skeleton)
│   ├── forms/              # Field, Input, Select, Textarea, Checkbox, RadioGroup, Toggle,
│   │                       # Chip, ImageUpload, MultiImageUpload
│   ├── layout/             # PublicLayout, AppLayout, Sidebar, Topbar, MobileNavigation
│   ├── wardrobe/           # ClothingCard, ClothingGrid
│   ├── outfits/            # OutfitCard
│   ├── marketplace/        # MarketplaceListingCard (+ row variant)
│   └── sustainability/     # ChartCard, ChartTooltip, SustainabilityMetricCard, ActivityTimeline
├── contexts/               # AuthContext, DemoModeContext, ToastContext
├── features/               # one folder per feature area (pages live here)
├── hooks/                  # useMediaQuery
├── lib/                    # api-client, validation (Zod), storage, images, utils, query-keys
├── mocks/                  # seed.ts (demo data), heuristics.ts (demo engines)
├── services/               # REST adapters + demo adapters behind one interface
├── types/                  # the domain contract shared by UI and services
└── constants/              # environment configuration
```

### Dual-mode service layer

Every service exposes the same signatures in both modes, so **no page branches on the data source**:

```
                       ┌───────────────────────────────┐
   pages ──────────▶   │  services/*.service.ts        │
                       │  (single interface)           │
                       └───────┬───────────────┬───────┘
                               │               │
              VITE_API_BASE_URL set?           │
                               │               │
                    ┌──────────▼───┐    ┌──────▼──────────────────┐
                    │ REST adapter │    │ demo adapter            │
                    │ api-client   │    │ services/demo/db.ts     │
                    │ (lib/api-    │    │ one seeded Database in  │
                    │  client.ts)  │    │ localStorage            │
                    └──────────────┘    └─────────────────────────┘
```

Services: `authService`, `wardrobeService`, `clothingAnalysisService`, `outfitService`,
`marketplaceService`, `requestService`, `transactionService`, `sustainabilityService`,
`notificationService`, `userService`.

Backend endpoints the frontend expects:

| Method | Endpoint |
| --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` |
| GET/POST | `/api/wardrobe`, `/api/wardrobe/:id` (+ `POST /api/wardrobe/:id/wear`) |
| POST | `/api/ai/analyze-clothing` → structured `ClothingAnalysis` |
| POST | `/api/ai/recommend-outfits` → `{ outfits: [...], rejectedItemIds: [] }` |
| GET/POST | `/api/outfits`, `/api/outfits/:id` |
| GET/POST | `/api/marketplace/listings`, `/api/marketplace/listings/:id`, `/mine` |
| GET/POST | `/api/requests`, `PATCH /api/requests/:id` |
| GET/PATCH | `/api/transactions`, `/api/transactions/:id` |
| GET/POST | `/api/sustainability/summary`, `/api/sustainability/activities` |
| GET/PATCH | `/api/notifications`, `/api/notifications/read-all` |
| PATCH | `/api/users/me`, `/api/users/me/preferences` |

Swap `VITE_API_BASE_URL` and the UI needs no changes.

### Shared data consistency

All demo state lives in **one** `DemoDatabase` object (`src/mocks/seed.ts` seeds it,
`src/services/demo/db.ts` persists it). That's why:

- Saving an analyzer result creates a real wardrobe item → it appears in My Wardrobe **and** is
  eligible for outfit generation.
- Saving an outfit writes to the same `outfits` collection the Saved Outfits page and dashboard read.
- Publishing a listing appears in Marketplace, My Listings, and marks the linked wardrobe item as
  `Listed`.
- Sending a request writes to the collection both the sender's and owner's My Requests views read
  from, and fires a notification for the owner.
- Accepting a request opens an **Active** transaction; only completing it records a circular
  activity in the sustainability log.
- Query-key invalidation after every mutation keeps every page in sync without a reload.

Demo data survives refreshes. **Profile & Settings → Demo data** has *Export* and *Reset* actions.

---

## Feature walkthrough

### Public site
Landing page (hero, problem/solution, four features, how it works, SDG section, marketplace preview,
final CTA, footer), How It Works, Features, Sustainability, and a filterable Marketplace Preview —
plus 404. Every CTA routes somewhere real.

### Auth & onboarding
Sign up (name/email/password/confirm/terms, Zod validation, password strength meter, visibility
toggles), login (remember me, forgot-password dialog), and a 4-step onboarding flow with progress,
Skip, and save-to-profile. Demo mode is labelled on every auth screen and never claims real
authentication.

### Overview dashboard
Welcome header, four summary cards, quick actions, recent activity timeline, wardrobe preview,
sustainability progress, requests needing attention and marketplace picks — all derived from the
shared data, with empty/loading/error states.

### AI Clothing Lifecycle Analyzer
Drag-and-drop or browse upload with type/size validation and preview → staged processing view →
structured report: identification, per-field confidence bars, condition observations with severity,
lifecycle recommendation with explanation and alternatives, **editable attributes**, explicit
confirmation checkbox, then save to wardrobe. Demo results are badged
“Sample heuristic engine — demo data, not a live AI model”.

### AI Sustainable Outfit Recommender
Occasion / style / weather / colour preferences, comfort and underuse toggles, avoid-colour chips,
and a selectable wardrobe grid with search and filters. Generation returns multiple outfits built
**only** from owned items — any returned id not in the wardrobe is dropped and reported. Cards offer
View Details, Save Outfit, Try Another Combination and Replace Item.

### Circular Marketplace
Search, category/condition/type/location filters and sorting. Listing cards and a detail page with
gallery, type-specific actions (Request Exchange / Request Donation / Express Resale Interest /
Request Repair Service), seller panel. Full create/edit listing forms with conditional fields and a
readiness checklist. My Listings (status tabs, edit, deactivate/reactivate, remove, view requests),
My Requests (received/sent, status tabs) and Transactions (active/completed/cancelled).

**Permission rules are enforced in the service layer and reflected in the UI:** you cannot request
your own listing, only owners can accept/decline, only requesters can cancel, and duplicate open
requests are rejected.

### Fashion Sustainability Dashboard
Summary metrics, monthly circular-activity bar chart, activity-type donut, wardrobe-usage bars,
cumulative progress area chart, a **published** rule-based score table with caps and levels,
achievements unlocked from real events, full activity history, and a methodology tab.

### Supporting pages
My Wardrobe (grid/list, search, category/colour/condition/status filters, sort), item detail with
valid-state-only actions (record wear, mark/complete repair, prepare donation, create listing, edit,
delete with confirmation), Saved Outfits, Notifications (unread state, mark read, mark all, clear),
Profile & Settings (profile, avatar upload, preferences, notification settings, security, demo data).

---

## Honesty rules the UI enforces

1. **Demo mode is always labelled** — auth screens, sidebar, topbar badge, dashboard banner, seeded
   rows (`Seeded demo`), and the analyzer/recommender results.
2. **The two AI features are structured tools, not a chatbot.** Sample engines are named as such.
3. **No invented environmental figures.** The app shows activity counts. It cites WRAP (2017) and the
   Ellen MacArthur Foundation for context, and explains why per-item CO₂/water savings are withheld.
4. **The sustainability score is an activity metric**, with every weight visible in-app.
5. **No fabricated completions.** Requests stay `Pending` until answered; transactions open as
   `Active` and only become `Completed` when a participant confirms.
6. **No invented wardrobe items** in outfit recommendations.

---

## Accessibility & responsive behaviour

- Semantic landmarks, `aria-*` on every interactive control, labelled inputs, `role="tablist"` tabs,
  focus-trapped dialogs (Escape + focus restore), `aria-live` toasts, skip link.
- Status is never communicated by colour alone — badges carry text and a dot/shape.
- Visible focus rings everywhere; `prefers-reduced-motion` respected.
- Tested at 390 px, 768 px, 1024 px, 1280 px and 1440 px: collapsing sidebar → drawer + bottom tab
  bar, stacked cards, single-column forms. **Zero horizontal overflow across all 23 routes.**
- `SafeImage` degrades broken URLs into a labelled placeholder, and self-heals when an image decodes
  before React attaches its `onLoad` handler.

---

## Verification performed

- `npx tsc --noEmit` — **0 errors** (strict mode, `noUnusedLocals`, `noUnusedParameters`).
- `npm run build` — succeeds; routes are code-split per page and vendor code is split into
  `react` (~66 kB gzip), `charts` (~117 kB gzip, loaded only by the sustainability dashboard) and
  `query` (~15 kB gzip) chunks.
- Headless-browser walkthroughs with **0 console errors / 0 page errors** covering: demo sign-in,
  sign-up → onboarding → provisioned workspace, analyzer upload → review → save, outfit generation →
  save, listing creation from a wardrobe item, request send/accept, transaction completion,
  notification read state, profile edit, demo reset, and refresh persistence.
- Overflow audit across all public and authenticated routes at 1280 px and 390 px (23 routes, 0 px
  horizontal overflow, authenticated screens included).

---

## Known limitations / backend dependencies

- **AI endpoints are not implemented here.** In API mode the frontend calls
  `POST /api/ai/analyze-clothing` and `POST /api/ai/recommend-outfits` and validates the shape of
  what comes back; the Express service (and its OpenAI key) lives on the server and is out of scope.
- **No real authentication in demo mode** — there is no credential store; the UI says so explicitly.
- **Cloudinary is prepared but optional.** Without a cloud name + unsigned preset, images are
  compressed to data URLs and stored in `localStorage` (browser-only).
- **No payments, delivery or messaging.** Requests are the communication channel; ReWear never claims
  a payment, handover or delivery has occurred.
- **No CO₂/water/waste estimates** — deliberately, pending a defensible documented method.
- Password reset is a UI flow only (no mail transport in this build).

---

## Screenshots

| | |
| --- | --- |
| Dashboard | ![Dashboard](docs/screenshots/05-dashboard-overview.png) |
| Wardrobe | ![Wardrobe](docs/screenshots/06-wardrobe.png) |
| Analyzer result | ![Analyzer](docs/screenshots/08-analyzer-result.png) |
| Outfit recommendations | ![Outfits](docs/screenshots/09-outfit-recommendations.png) |
| Marketplace | ![Marketplace](docs/screenshots/10-marketplace.png) |
| Sustainability | ![Sustainability](docs/screenshots/14-sustainability.png) |
| Mobile | ![Mobile](docs/screenshots/16-mobile-dashboard.png) |

All 17 captures (including requests, transactions, listing detail, settings and mobile views) are in
`docs/screenshots/`.
