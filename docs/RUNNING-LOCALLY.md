# Running ReWear on localhost

Two ways to present the app from your own machine. Option A is what you want for a
classroom/lab demo; Option B is for a machine without Node.js or a room with bad Wi-Fi.

---

## Option A — dev server (recommended for development demos)

**Requires:** Node.js 18+ (tested on 20.20.2) and npm.

```bash
# 1. from the project root (the folder containing package.json)
npm install          # ~30 s, needs internet once
npm run dev          # → http://localhost:5173
```

Open **http://localhost:5173** in Chrome/Edge/Firefox. Keep the terminal open — closing it
stops the server.

Useful flags:

```bash
npm run dev -- --port 3000          # different port
npm run dev -- --host               # expose on your LAN (see "Show it on a phone")
npm run typecheck                   # prove 0 TypeScript errors, live
```

Stop the server with `Ctrl + C`.

---

## Option B — production build (recommended for the actual presentation)

This is what you demo when you do not want a watcher recompiling mid-talk.

```bash
npm install
npm run build        # type-checks + builds to dist/, ~10 s
npm run preview      # → http://localhost:4173
```

`npm run preview` serves the built bundle from `dist/`. The app behaves identically; it is
simply faster and immune to a file-watcher hiccup. **Use this on presentation day.**

Any static server works too:

```bash
npx serve dist -l 4173      # or:  python3 -m http.server 4173 --directory dist
```

> Because the app uses client-side routing (`createBrowserRouter`), a plain static server that
> does not rewrite unknown paths to `index.html` will 404 on a **hard refresh** of a deep link
> such as `/app/sustainability`. Vite's `preview` already handles the fallback; if you use
> `python -m http.server`, always start from `/` and navigate with clicks.
> A one-file `serve.json`/`netlify.toml` rewrite is enough for any host you deploy to later.

---

## Show it on a phone / second screen (same Wi-Fi)

```bash
npm run dev -- --host      # or: npm run preview -- --host
```

Vite prints a `Network:` URL, e.g. `http://192.168.0.42:5173`. Open that on the phone.
If it does not load, allow Node through the OS firewall for private networks, and make sure
both devices are on the same SSID (not guest Wi-Fi / mobile data).

The layout is responsive down to 390 px: below `lg` the sidebar becomes a drawer plus a bottom
tab bar — that is worth showing on purpose.

---

## The demo account

On `/login`, click **“Continue with the demo account”**.

| Field | Value |
| --- | --- |
| Email | `demo@rewear.app` |
| Password | `rewear123` |

Or register a new account: every new demo account is provisioned with its own consistent
workspace (10 wardrobe items, marketplace listings, one pending request thread, one active
transaction). Sign-up → 4-step onboarding → Overview.

**Before you present**, open **Settings → Reset demo data** so you start from the pristine seed.
Data lives in that browser profile's `localStorage` under `rewear.demo.db.v2`; nothing leaves
the machine. Clearing site data is the same as a reset.

---

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| `Port 5173 is already in use` | Vite auto-picks 5174 and prints the URL — or kill the old process (`lsof -ti:5173 \| xargs kill`). |
| Blank page after an update | Hard reload (`Ctrl+Shift+R`). The storage key is versioned, so stale data is discarded automatically. |
| `npm install` fails behind a proxy | Set `npm config set proxy`/`https-proxy`, or use a pre-installed `node_modules` copy from a machine that has it. |
| Images or fonts missing | Everything is bundled (WebP + `@fontsource`) — no CDN calls. If images break, the build is stale: re-run `npm run build`. |
| Audio/video or external asset 404s | There are none by design; the app is fully self-contained. |
| You need offline | Build once on the presentation machine, then run `npm run preview` with no internet. Nothing external is fetched at runtime. |

---

## Presenting checklist

1. `npm ci && npm run build && npm run preview` (or `npm run dev`) the night before — verify it boots.
2. Open `http://localhost:4173` in a **fresh incognito window** so no old state interferes.
3. Sign in with the demo account, then **Settings → Reset demo data**.
4. Pin the tab. Keep a second tab on `/docs/RUNNING-LOCALLY.md` (this file) for troubleshooting.
5. Zoom the browser to 110–125 % (`Ctrl +`), hide the bookmarks bar (`Ctrl+Shift+B`), go full screen (`F11`).
6. For Q&A, the strongest screens are **Sustainability → Method** (why CO₂ figures are withheld,
   WRAP 2017 citation) and **Settings** (demo-mode disclosure).
