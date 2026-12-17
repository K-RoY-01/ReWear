# Running ReWear on a new computer

A complete, from-scratch setup for any machine — Windows, macOS or Linux.
Follow it top to bottom; each part ends with something you can check before
moving on.

**Time:** ~15 minutes, most of it watching `npm` download packages.
**You need:** Node.js 20+, PostgreSQL, and this project folder.

---

## Part 1 — Install the prerequisites

### Node.js 20 or newer

Download the **LTS** installer from <https://nodejs.org> and accept the defaults.

Check it — open a terminal and run:

```bash
node --version
```

You need `v20.x` or higher. The API refuses to start on older versions.

> npm comes bundled with Node; you do not install it separately.

### PostgreSQL

**Windows** — install from <https://www.postgresql.org/download/windows/>.
Remember the password you set for the `postgres` superuser; you need it in Part 4.
Leave the port at `5432`. Let the installer register it as a Windows service
(`postgresql-x64-17`), so it starts with the machine.

**macOS:**

```bash
brew install postgresql@17
brew services start postgresql@17
```

**Ubuntu / Debian:**

```bash
sudo apt install postgresql
sudo systemctl start postgresql
```

Check it is running:

```bash
psql --version
```

---

## Part 2 — Get the project onto the machine

Either unzip the project archive wherever you want it (a folder **without
spaces** avoids a lot of quoting pain), or clone your repository.

You should end up with a folder containing:

```
rewear/
├── src/            ← React frontend source
├── backend/        ← Express + Prisma API
├── public/
├── package.json
└── README.md
```

Everything below is run from `rewear/` unless it says otherwise.

---

## Part 3 — Install dependencies

There are **two** `package.json` files and both matter:

```bash
cd rewear
npm ci
cd backend
npm ci
```

`npm ci` installs exactly the versions in the lockfile — faster and more
reproducible than `npm install`.

> Skipping the **root** install is the most common cause of a confusing
> `Cannot find module 'tailwindcss'` error later. Do both.

---

## Part 4 — Create the database

### If PostgreSQL is not already on the machine

```bash
# connect as the superuser (Windows: use SQL Shell / psql from the Start menu)
psql -U postgres
```

```sql
CREATE DATABASE rewear;
\q
```

That is enough — the app connects as `postgres` with the password you set during
installation.

### If you prefer a dedicated user (recommended on a shared machine)

```sql
CREATE USER rewear WITH PASSWORD 'rewear';
CREATE DATABASE rewear OWNER rewear;
\q
```

Use the matching connection string in Part 5.

---

## Part 5 — Configure `backend/.env`

The API reads its configuration from `backend/.env`. Create it:

```bash
cd rewear/backend
cp .env.example .env      # Windows: copy .env.example .env
```

Then edit it. **Two values are mandatory:**

```ini
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/rewear"
AUTH_SECRET=replace-me-with-a-long-random-string
```

Generate a good secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

If you created a dedicated user in Part 4, the URL is
`postgresql://rewear:rewear@127.0.0.1:5432/rewear`.

Everything else is optional and degrades gracefully:

| Variable | Without it |
| --- | --- |
| `OPENAI_API_KEY` | AI features use the labelled sample engine (still fully clickable) |
| `OPENAI_BASE_URL` / `OPENAI_MODEL` | Point the AI at a free provider — see Part 9 |
| `CLOUDINARY_*` | Uploads are stored in `backend/uploads/` on disk |
| `GOOGLE_CLIENT_ID` / `_SECRET` | "Continue with Google" is hidden; password sign-in works |

### Rules that save you an hour

- **One `=` per line.** `DATABASE_URL=DATABASE_URL=postgresql://…` fails with a
  `P1012` schema error.
- No spaces around `=`.
- If a password contains `@ : / # %`, percent-encode it (`@` → `%40`,
  `#` → `%23`, `:` → `%3A`, `/` → `%2F`).
- Never commit `.env` — it is gitignored already.

---

## Part 6 — Create the tables and seed demo data

```bash
cd rewear/backend
npx prisma migrate deploy
npx prisma generate
npm run seed
```

`migrate deploy` builds the schema from the committed migrations — it never
drops data. `npm run seed` loads the demo wardrobe, marketplace listings and the
three demo accounts.

> **`npx` runs from Command Prompt on Windows.** If PowerShell objects with
> *"running scripts is disabled on this system"*, either use `cmd`, or run
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or call
> `npx.cmd` / `npm.cmd` explicitly.

---

## Part 7 — Build and start

```bash
cd rewear
npm run build
cd backend
npm run build
npm start
```

Open **http://localhost:5000** — frontend and API served from one origin, so the
httpOnly session cookie, uploaded images and seeded photos all just work.

**Sign in:**

| Account | Password |
| --- | --- |
| `ayesha@rewear.app` | `rewear123` |
| `rahim@rewear.app` | `rewear123` |
| `maya@rewear.app` | `rewear123` |

Checkpoint: `http://localhost:5000/api/health` should report the database as
connected, and name whichever AI model is configured (or `demo-fallback`).

---

## Part 8 — Running it again tomorrow

Setup is a one-time cost. After the first run:

```bash
cd rewear/backend
npm start
```

That is the whole launch procedure. No migrate, no seed, no build.

Rebuild only when source files change:

| Changed | Rebuild |
| --- | --- |
| `src/**` (frontend) | `npm run build` in `rewear/` |
| `backend/src/**` | `npm run build` in `backend/` |
| `backend/prisma/schema.prisma` | `npx prisma migrate deploy` then rebuild |

`npm run seed` **resets** the demo data — it is not a backup step.

### Developer mode (hot reload)

If you are editing code, run two terminals instead:

```bash
# terminal 1
cd rewear/backend && npm run dev      # API on :5000, restarts on save
```

```bash
# terminal 2
cd rewear && npm run dev              # Vite on :5173, proxies /api to :5000
```

Use **http://localhost:5173** in that mode. The proxy keeps everything
same-origin, so cookies behave identically.

---

## Part 9 — Optional: enable the AI features for free

Free, no card required:

1. Get a key at <https://aistudio.google.com> → *Get API key*.
2. In `backend/.env`:

```ini
OPENAI_API_KEY=your_gemini_key
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
OPENAI_MODEL=gemini-flash-lite-latest
```

3. Restart and confirm `http://localhost:5000/api/health` names that model.

`gemini-flash-lite-latest` is recommended because the browser gives up on any
request after 20 seconds and the larger Flash models can exceed that while
reasoning. `gemini-flash-latest` also works if you don't mind waiting.

**Groq is no longer a free option for this app:** its free vision models
(Llama 4 Scout, Llama 3.3 70B) were shut down in mid-2026, so the Clothing
Analyzer — which sends a photo — cannot work there. The Outfit Recommender,
which is text-only, still can.

Without any key the app is fully usable: the analyzer and recommender return
results from a local sample engine, clearly labelled as demo output.

---

## Part 10 — Optional: Google sign-in

1. <https://console.cloud.google.com> → new project.
2. **APIs & Services → OAuth consent screen** → External → fill in the app name
   and your email.
3. **Credentials → Create credentials → OAuth client ID → Web application**.
4. Authorised redirect URI — exactly:

   ```
   http://localhost:5000/api/auth/google/callback
   ```

5. Put both values in `backend/.env`:

```ini
GOOGLE_CLIENT_ID=…apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-…
```

6. Restart. `http://localhost:5000/api/auth/providers` should now say
   `{"password":true,"google":true}`.

While the consent screen is in **Testing** mode only listed test users can sign
in — add them under *OAuth consent screen → Test users*, or everyone else gets
`403: access_denied`.

Full walkthrough with the security rationale: [`GOOGLE-SIGN-IN.md`](./GOOGLE-SIGN-IN.md).

---

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `ENOENT … open '…\ReWear\package.json'` | Wrong folder. `npm start` must run inside `backend/` |
| `'psql' is not recognized` | PostgreSQL is installed but its `bin` folder is not on PATH. Use SQL Shell from the Start menu, or run `"C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres` |
| `P1012 … URL must start with the protocol postgresql://` | `DATABASE_URL` is malformed or the key is doubled: `DATABASE_URL=DATABASE_URL=…` |
| `P1001 Can't reach database server` | PostgreSQL is not running, or wrong port. Check the service / `systemctl status postgresql` |
| `Invalid environment configuration` | A required value is missing or malformed. The console lists every offending field |
| `running scripts is disabled on this system` | PowerShell policy. Use `cmd`, or `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or call `npm.cmd` / `npx.cmd` |
| `EADDRINUSE :5000` | An old server still owns the port. Close that window, or `netstat -ano \| findstr :5000` → `taskkill /PID <pid> /F` |
| `Cannot find module 'tailwindcss'` when running backend tests | The root `npm ci` was skipped. Run it from `rewear/` |
| Frontend still shows old behaviour after a rebuild | Browser cache. `Ctrl+Shift+R`, and make sure only one server is on :5000 |
| AI says *"did not respond in time"* | That message is a catch-all, not a timeout. The real provider error is in the server console |
| AI returns "Demo sample result" | No key, an invalid key, or a rate limit. The banner names the actual reason |
| Google returns `redirect_uri_mismatch` | The console URI differs from `http://localhost:5000/api/auth/google/callback` — no trailing slash, `http` not `https` |
| Google returns `403 access_denied` | Consent screen still in Testing and you are not a listed test user |

---

## Verification checklist

Run through this after any setup on a new machine:

- [ ] `http://localhost:5000/api/health` → `ok`, database connected
- [ ] Sign in as `ayesha@rewear.app` / `rewear123`
- [ ] **My Wardrobe** lists 15 items with photos
- [ ] **Clothing Analyzer** returns a result (labelled live AI or demo)
- [ ] **Outfit Recommender** builds combinations from the wardrobe
- [ ] **Marketplace** shows 5 seeded listings
- [ ] **Sustainability** dashboard renders the score and charts
- [ ] Settings toggles sit inside their tracks in both positions
- [ ] If configured: **Continue with Google** appears and completes
