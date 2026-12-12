# Running ReWear on localhost

ReWear is two processes: a **React frontend** (Vite, port 5173) and a
**REST API** (Express, port 5000) backed by **PostgreSQL**. This guide covers running both, presenting
the app, and fixing the things that usually go wrong.

If you only want to click through the interface with no database, jump to
[Option C — frontend only](#option-c--frontend-only-demo-mode).

---

## Option A — the full stack (recommended)

**Requires:** Node.js 18+ (tested on 20.20.2), npm, and PostgreSQL 15+ (tested on 17).

### 1. Database

Create a database and a user (once):

```bash
psql -U postgres -c "CREATE USER rewear WITH PASSWORD 'rewear';"
psql -U postgres -c "CREATE DATABASE rewear OWNER rewear;"
```

Your connection string is:

```
postgresql://rewear:rewear@127.0.0.1:5432/rewear
```

### 2. API

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and set **`DATABASE_URL`** and **`AUTH_SECRET`** (any long random string, 32+
characters). Everything else has a working default.

```bash
npm install
npx prisma migrate deploy     # create the tables
npm run seed                  # optional: the demo workspace
npm run dev                   # → http://localhost:5000
```

Check it:

```bash
curl -s http://localhost:5000/api/health
```

```json
{ "status": "ok", "database": "connected", "ai": "demo-fallback", "storage": "local-disk" }
```

`ai: demo-fallback` and `storage: local-disk` are expected without an OpenAI key and Cloudinary
credentials — the app is fully usable, and it labels that honestly rather than pretending otherwise.
API documentation is at **http://localhost:5000/api/docs**.

### 3. Frontend

In a second terminal, from the project root:

```bash
npm install
echo "VITE_API_BASE_URL=/api" > .env.local
npm run dev                   # → http://localhost:5173
```

`VITE_API_BASE_URL=/api` makes the browser talk to Vite, which proxies `/api`, `/uploads` and `/seed`
to the API. That keeps the session cookie same-origin, so there is no CORS setup and images work
everywhere — including inside a hosted preview pane, where `localhost:5000` is not reachable from the
viewer's machine.

### 4. Sign in

| Email | Password | What you see |
| --- | --- | --- |
| `ayesha@rewear.app` | `rewear123` | 10 garments, 2 outfits, 47 points, Sprout level |
| `rahim@rewear.app` | `rewear123` | The counterpart for exchanges and repair services |
| `maya@rewear.app` | `rewear123` | A second member, so the marketplace looks alive |

Signing in as two of them in two browser profiles is the best way to demo a request end to end:
Maya requests a listing, Ayesha accepts it, both see the transaction.

---

## Option B — production build

```bash
npm run build        # type-check + bundle to dist/
npm run preview      # → http://localhost:4173
```

The preview server also proxies the API (configured in `vite.config.ts`), so the same `.env.local`
works. `npm run preview` is faster and immune to a file-watcher hiccup — **use this on presentation
day.**

> The app uses client-side routing (`createBrowserRouter`). A static server that does not rewrite
> unknown paths to `index.html` will 404 on a hard refresh of a deep link such as
> `/app/sustainability`. Vite's `preview` handles the fallback; if you use
> `python -m http.server`, always start from `/` and navigate with clicks.

### Show it on a phone (same Wi-Fi)

```bash
npm run dev -- --host
```

Vite prints a `Network:` URL, e.g. `http://192.168.0.42:5173`. Open it on the phone — but note the API
proxy target is `127.0.0.1:5000`, which is correct because the *proxy* runs on your machine. If the
phone cannot load anything, allow Node through the OS firewall for private networks.

The layout is responsive down to 360 px: below `lg` the sidebar becomes a drawer plus a bottom tab bar.

---

## Option C — frontend only (demo mode)

No database, no API, nothing to install but Node:

```bash
npm install
npm run dev          # with no VITE_API_BASE_URL set
```

The app runs entirely against a seeded dataset in `localStorage`, with every screen working. It says
so on screen — a demo banner and explicit copy on any screen whose data is local.

On `/login`, choose **“Continue with the demo account”**, or register: every new demo account gets its
own consistent sample workspace. Data lives under the `rewear.demo.db.v2` key in that browser profile;
nothing leaves the machine, and clearing site data is the same as a reset.

This is the right option for a machine without PostgreSQL, or a room where installing things is not an
option.

---

## Presenting checklist

1. The night before: `npm run build` in the root, `npm run seed` in `backend/`, then start the API and
   `npm run preview`. Confirm both are up.
2. Open the frontend in a **fresh incognito window** so no stale session interferes.
3. Sign in as **Ayesha**. Confirm the dashboard shows **10 wardrobe items** and **47 points / Sprout** —
   that is the seeded baseline.
4. Keep a second terminal visible with the API logs; they show every request and every rejected rule.
5. Browser zoom 110–125 % (`Ctrl +`), bookmarks bar hidden (`Ctrl+Shift+B`), full screen (`F11`).
6. For Q&A, the strongest screens are **Sustainability → Score & rules** (the published formula and the
   "not an official sustainability rating" disclaimer) and **Analyzer → result** (a labelled sample
   result, with material hedged as "possibly").

---

## If something goes wrong

| Symptom | Cause and fix |
| --- | --- |
| Frontend shows errors on every screen | The API is not running. Start `npm run dev` in `backend/` and re-check `/api/health`. |
| `Can't reach the API` toast | `.env.local` is missing or wrong. It should contain `VITE_API_BASE_URL=/api`. Restart Vite after changing it — Vite reads env at startup. |
| `Port 5173 is already in use` | Vite picks 5174 and prints the URL, or kill the old process: `lsof -ti:5173 \| xargs kill`. |
| `Port 5000 is already in use` | Kill the old API: `lsof -ti:5000 \| xargs kill`. |
| Images do not appear | Asset URLs are origin-relative and served through the Vite proxy. If you opened the frontend on a different port than Vite, restart it so the proxy applies. |
| `429 Too many requests` | Rate limiting is doing its job (20 auth attempts per 15 minutes). Wait, or raise `AUTH_RATE_LIMIT_MAX` in `backend/.env` and restart. |
| Prisma: `P1001 can't reach database` | PostgreSQL is not running, or `DATABASE_URL` is wrong. Check `pg_isready`. |
| Prisma: `Environment variable not found: DATABASE_URL` | `backend/.env` is missing. Copy `.env.example` and set the value. |
| Migrations out of date after a pull | `npx prisma migrate deploy` in `backend/`. |
| Want a clean demo again | `cd backend && npm run db:reset` — drops, re-migrates and re-seeds. **Development only.** |
| `npm install` fails behind a proxy | `npm config set proxy` / `https-proxy`, or copy a working `node_modules`. |

---

## Useful commands

```bash
# Backend
npm run dev            # tsx watch on :5000
npm test               # 60 integration tests (uses a separate rewear_test database)
npm run typecheck      # 0 errors expected
npm run seed           # idempotent demo data
npm run db:reset       # drop + migrate + seed (dev only)

# Frontend
npm run dev            # Vite on :5173
npm test               # 18 tests
npm run typecheck      # 0 errors expected
npm run build          # production bundle
npm run preview        # serve the bundle on :4173
```
