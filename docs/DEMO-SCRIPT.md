# Demo script — ReWear showcase

**Duration:** 8–10 minutes, no network dependency beyond the page load.
**Environment:** the deployed demo build — https://k-roy-01.github.io/ReWear/
**Mode:** demo mode (the app runs from local browser storage; no API, no database).
**Account:** `rahim@rewear.app` / `rewear123`

The demo build is deliberately separate from the API build. Nothing in this script needs the
backend, an API key, or a database, so a dead network on the stage cannot stop the demo —
only a cold browser cache can.

---

## Before you start (2 minutes, off stage)

- [ ] Open the URL in the browser you will present from, and sign in once.
- [ ] Reload the page to confirm the session survives a refresh.
- [ ] Open a second tab with the repository: https://github.com/K-RoY-01/ReWear
- [ ] Set browser zoom to 100% and hide the bookmarks bar (Ctrl+Shift+B).
- [ ] Have `docs/screenshots/` open in a file manager in case a screen fails and you show
      the screenshot instead.

If the app looks empty or stale: sign out, hard-refresh with Ctrl+F5, sign in again.

---

## The script

### 1. Landing page — 45 s

**Show:** the open page, before signing in.
**Say:** what ReWear is in one sentence — "a circular-fashion platform for the clothes you
already own: wardrobe, AI-assisted analysis, outfit recommendations, and a marketplace to
exchange, donate, resell or repair."

**Point at:** the sustainability framing (SDG 12 primary, 13 and 8 secondary) and the promise
that the product does not invent numbers.

### 2. How it works / Features — 45 s

**Do:** click `How it works`, then `Features`. Scroll once per page.
**Say:** these are static pages, deliberately — they explain the product without needing a
session. [VERIFY the two links are visible in the deployed build]

### 3. Sustainability preview — 30 s

**Do:** open the public sustainability page and scroll to the scoring rules.
**Say:** the score is rule-based and capped, with the caps documented — this is a product
decision so the number means something and cannot be gamed.

### 4. Sign in — 30 s

**Do:** sign in with `rahim@rewear.app` / `rewear123`.
**Say:** the account is pre-populated with a wardrobe and history so the demo shows a real
state rather than empty screens.

### 5. Dashboard — 60 s

**Do:** show the dashboard overview: wardrobe counts, recent activity, sustainability summary.
**Say:** everything here is derived from the same seeded records shown later — the point is
that one dataset drives the whole product.

### 6. Wardrobe — 60 s

**Do:** open `Wardrobe`, show the grid, open one item, then use a filter.
**Say:** each garment carries the attributes the rest of the product uses: category, material,
wear log, and condition.

### 7. Add a garment — 45 s

**Do:** `Add garment`, fill the minimum required fields, save.
**Say:** validation is server-defined in API mode and mirrored in demo mode; the form refuses
incomplete input rather than inventing defaults. [VERIFY: form submits in demo mode]

### 8. Clothing lifecycle analyzer — 90 s — the centrepiece

**Do:** open `Analyzer`, submit one garment, then open the result page.
**Say:** the analyzer returns a structured assessment — condition, reuse options, and a
recommendation — with the model name shown. If the AI provider is unreachable, the app falls
back to a labelled sample engine and says so on the result, rather than presenting fabricated
output as model output.

**Point at:** the label that identifies the engine used. That label is the honesty rule made
visible.

### 9. Outfit recommender — 60 s

**Do:** open `Outfits`, run a recommendation, open one suggestion, save it, then show
`Saved outfits`.
**Say:** recommendations are built only from garments the user actually owns, and a request can
pin up to three specific items with the `preview:` identifiers — that limit is enforced, not
suggested.

### 10. Marketplace — 90 s

**Do:** open `Marketplace`, show the listing grid, open one listing.
**Say:** four intents — exchange, donation, resale and repair — each with its own flow, and the
listing states are a real state machine (open → requested → accepted → completed, with rejected
and cancelled as terminal states).

### 11. Request and transaction — 60 s

**Do:** request the listing, then open `Requests` and `Transactions`.
**Say:** a request is a record with a state, not an email; the transaction only exists once a
request has been accepted. On a sale the screen shows each person one action — the seller marks the
order dispatched, the buyer confirms receipt — so neither side can close a handover for the other.
Nothing here can be fabricated by the interface.

### 12. Sustainability dashboard — 60 s

**Do:** open `Sustainability`, show the per-action breakdown and the disclaimer.
**Say:** every point is traceable to a logged action, caps are applied per category, and the
dashboard carries a disclaimer that these are product rules rather than a carbon measurement.

### 13. Notifications and settings — 30 s

**Do:** open `Notifications`, then `Settings`. Change one display field and save.
**Say:** notifications are per-user records; settings persist to the profile, not to
local state only. [VERIFY in demo mode]

### 14. Close — 30 s

**Do:** return to the repository tab.
**Say:** point at CI (green on every push), the two merged pull requests with reviews, the open
issue board, and the weekly updates — the project process is visible in the same place as the
code.

---

## If something breaks

| Symptom | Recovery |
| --- | --- |
| A screen is empty | Ctrl+F5, then sign in again |
| Session lost | Sign in with `ayesha@rewear.app` / `rewear123` |
| AI screen hangs | Wait for the labelled fallback, or skip to §10 — say "the fallback is labelled, which is the point" |
| Page 404s | The Pages deploy may be mid-run; open the repository's Actions tab and show the last green run |
| Anything else | Show the matching screenshot from `docs/screenshots/` and continue |

---

## What not to claim

- No carbon, water or waste figures — the product has none, by design.
- No real payments — resale flow is modelled, not processed.
- No admin console and no outbound email in this version. The SRS records both as gaps.
- No timeout on a dispatched order — if the buyer never confirms, it stays open. There is no
  scheduling job in this version, so say so rather than implying one.

Saying one honest limitation out loud is worth more than glossing over it, and the SRS
already documents each one.