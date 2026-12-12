# Deployment notes

Everything needed to run ReWear outside a laptop. The README covers local development; this document
covers the decisions that only matter once other people can reach the application.

---

## 1. Topology

Two deployables:

```
        ┌──────────────────────────────────────────┐
        │  Static host / CDN                       │
        │  frontend `dist/` (React SPA)            │
        └───────────────┬──────────────────────────┘
                        │  /api, /uploads, /seed  (proxied)
        ┌───────────────▼──────────────────────────┐
        │  Node 20 process                         │
        │  Express API  (dist/src/server.js)       │
        └───────────────┬──────────────────────────┘
                        │
        ┌───────────────▼──────────┐   ┌────────────────────┐
        │  PostgreSQL 17 (managed) │   │ Cloudinary (optional)│
        └──────────────────────────┘   └────────────────────┘
```

**Serve both from one origin.** There are two ways to get there:

1. **Let the API serve the SPA.** Build the frontend, then point `FRONTEND_DIST` at `dist/` (it is
   auto-detected at `../dist` if you build inside the repo). One Node process then serves the app, the
   API, uploads and seeded imagery. Simplest to operate and impossible to get CORS wrong.
2. **Reverse-proxy** `/api`, `/uploads` and `/seed` from your static host to the API (nginx example in
   §7).

Either way the session cookie stays first-party, no CORS preflight is needed, and asset URLs stay
origin-relative so nothing has to be rewritten per environment.

If you must split origins, see §4.

---

## 2. Backend

```bash
cd backend
npm ci
npx prisma migrate deploy        # NEVER `migrate dev` in production
npm run build                    # → dist/src/server.js
NODE_ENV=production npm start
```

`src/config/env.ts` validates the environment with Zod at boot and exits on anything invalid — a
misconfigured deploy fails immediately and loudly instead of halfway through a request.

### Required environment

| Variable | Notes |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Platform-provided in most PaaS environments |
| `DATABASE_URL` | Managed PostgreSQL with TLS (`?sslmode=require`) |
| `AUTH_SECRET` | 32+ random bytes, unique per environment |
| `CORS_ORIGIN` | Exact frontend origin(s), comma-separated |

Generate the secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

### Optional, but recommended before a public demo

| Variable | Effect if unset |
| --- | --- |
| `OPENAI_API_KEY` (+ `OPENAI_MODEL`) | Analyzer and recommender use the labelled heuristic fallback |
| `AI_FALLBACK_ON_ERROR` | Default `true`: a configured-but-refusing provider (no credit, revoked key) still serves the labelled sample engine, marked `source: "demo"` with the cause named. Set `false` to fail loudly. |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | Uploads are written to local disk |
| `PUBLIC_BASE_URL` | Asset URLs stay origin-relative (correct when proxied) |
| `FRAME_ANCESTORS` | Defaults cover localhost and `https://*.e2b.app` |

The API never pretends these are configured: `GET /api/health` reports the true mode.

```json
{ "status": "ok", "database": "connected", "ai": "demo-fallback", "storage": "local-disk" }
```

---

## 3. Frontend

```bash
npm ci
VITE_API_BASE_URL=/api npm run build     # → dist/
```

`VITE_*` variables are **inlined at build time**. Changing them requires a rebuild; setting them on the
host at runtime does nothing. This is the single most common deployment mistake with Vite.

Recommended: `VITE_API_BASE_URL=/api` plus the reverse proxy from §1.

---

## 4. Splitting origins (only if you must)

1. Backend: `CORS_ORIGIN=https://app.example.com`, `PUBLIC_BASE_URL=https://api.example.com`.
   `PUBLIC_BASE_URL` makes stored asset URLs absolute so the browser can fetch them cross-origin.
2. Frontend build: `VITE_API_BASE_URL=https://api.example.com/api`.
3. Cookies: with `NODE_ENV=production` the session cookie is `SameSite=None; Secure`, which requires
   **HTTPS on both origins** and a browser that accepts third-party cookies.
4. `FRAME_ANCESTORS` must list any origin that embeds the app.

Because third-party cookie restrictions keep tightening in browsers, same-origin proxying (§1) is
strongly preferred.

---

## 5. Database

- `prisma migrate deploy` on every release, before starting the new process. Migrations in
  `backend/prisma/migrations` are the source of truth; never edit an applied migration.
- Take a backup before the first deploy and before any migration that drops or rewrites a column.
- `npm run seed` is for the demo workspace. It is idempotent and only deletes rows it created
  (`isSeedAccount` users, `purpose: 'seed'` uploads), but **do not run it against a database holding
  real user data** without reading `prisma/seed.ts` first.
- `npm run db:reset` **drops the database**. It exists for local development only.
- Connection pooling: with a pooler (PgBouncer, Supabase, Neon), append `?pgbouncer=true` and keep the
  Prisma connection limit low.

---

## 6. File storage

Local disk (`backend/uploads/`) is fine for a single instance on a persistent volume. It breaks on
ephemeral filesystems (many PaaS container runtimes) and across multiple instances. For anything
public, configure the three Cloudinary variables — the integration already exists and needs no code
change.

If you stay on local disk:

- Mount a persistent volume at `backend/uploads`.
- Serve `/uploads` from the same reverse proxy as `/api`.
- Include the directory in backups; it is not reproducible from the database.

---

## 7. Reverse proxy

nginx in front of the API and the static build:

```nginx
server {
  listen 443 ssl http2;
  server_name app.example.com;

  root /var/www/rewear/dist;
  index index.html;

  # SPA routing — every unknown path is the app, not a 404.
  location / {
    try_files $uri $uri/ /index.html;
  }

  location ~ ^/(api|uploads|seed)/ {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 8m;   # slightly above UPLOAD_MAX_MB
  }

  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml application/xml;
}
```

Notes:

- `X-Forwarded-For` matters: rate limiting keys on the client IP.
- `client_max_body_size` must exceed `UPLOAD_MAX_MB` (6 MB), or large photos fail at the proxy with a
  confusing 413 before the API sees them.
- Hashed assets under `/assets/` can be cached forever; `index.html` must not be cached.

---

## 8. Security checklist

- [ ] HTTPS everywhere. `SameSite=None; Secure` cookies require it.
- [ ] `AUTH_SECRET` is random, unique per environment, stored in a secret manager.
- [ ] `CORS_ORIGIN` lists exact origins — no `*` with credentials.
- [ ] Rate limits sized for real traffic (`RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_MAX`, `AI_RATE_LIMIT_MAX`).
      Defaults: 600 / 20 / 20 per 15 minutes.
- [ ] Database user is not a superuser and owns only the application schema.
- [ ] `backend/.env` is never committed (it is gitignored) and never baked into a container image.
- [ ] Helmet defaults stay on; CSP `frame-ancestors` is narrowed to the origins that legitimately embed the app.
- [ ] Uploads capped (`UPLOAD_MAX_MB`), type-checked, and stored outside the code directory.
- [ ] Application logs do not contain passwords, tokens or full cookie headers (Pino redacts them).

---

## 9. Observability

- `GET /api/health` — liveness plus integration modes. Point the platform probe here.
- Pino emits structured JSON (`LOG_LEVEL` controls verbosity). Every request carries an id.
- Watch for repeated `429`s (limit too tight or an abusive client) and `AI_INVALID_RESPONSE`
  (model returning unparseable output — the fallback keeps the UI working, but it means the AI path
  is degrading).
- **`AI_QUOTA_EXHAUSTED` means billing, not traffic.** It is logged whenever the provider refuses on
  credit. With `AI_FALLBACK_ON_ERROR=true` the feature keeps working on sample data, which makes this
  easy to miss — watch the logs or `GET /api/health`, and top up the provider account.
- Self-hosted images are inlined (base64) before being sent to the provider, so a very large
  `UPLOAD_MAX_MB` costs tokens as well as bandwidth. 6 MB is a sensible ceiling.

---

## 10. Release checklist

```bash
# 1. Verify
cd backend && npm ci && npm run typecheck && npm test
cd .. && npm ci && npm run typecheck && npm test && npm run build

# 2. Migrate
cd backend && npx prisma migrate deploy

# 3. Deploy API, then frontend (backend first: the API tolerates an old client, not vice versa)

# 4. Smoke test
curl -fsS https://api.example.com/api/health | jq
# sign in, open the analyzer, run one analysis, browse the marketplace
```

Rollback: redeploy the previous build. If a migration must be undone, do it with a **new** forward
migration — never hand-edit the database, or the migration history stops matching reality.
