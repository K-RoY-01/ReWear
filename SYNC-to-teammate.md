# Getting your changes onto your teammate's computer

Your project is a **git repository** (43 commits on `main`, 384 tracked files, ~27 MB with history).
That matters: you do not need to copy folders around. Git moves exactly the source files that changed,
keeps a history you can both see, and skips the things that must never be copied (`node_modules/`,
`dist/`, `.env`).

Pick one route:

| Route | Use when | Effort |
| --- | --- | --- |
| **A. GitHub** | She can sign in to the GitHub repo (`K-RoY-01/ReWear`) | one push, one pull |
| **B. Offline bundle** | No GitHub access, or the repo is private and she has no account yet | one file over USB/Drive |

Both end with the same "on her machine" steps in §3.

---

## 1. First: commit everything you changed

Nothing reaches her until it is committed. On **your** computer:

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```text
git status
```

Everything you fixed should be listed as committed (`working tree clean`). If files are still
modified, commit them:

```text
git add -A
```

```text
git commit -m "Fixes from the showcase prep: outfit slots, COD, location search, dialog focus"
```

If git complains that it does not know who you are, set it once:

```text
git config user.name "Kanta Roy"
```

```text
git config user.email "kanta@rewear.app"
```

---

## 2A. Route A — through GitHub

On **your** computer, check the remote exists:

```text
git remote -v
```

- Prints a `origin` line → go to the push below.
- Prints nothing → add it once:

```text
git remote add origin https://github.com/K-RoY-01/ReWear.git
```

Push:

```text
git push -u origin main
```

On **her** computer:

```text
cd /d C:\path\to\her\rewear
```

```text
git status
```

- If she has her own uncommitted edits, keep them first: `git stash` (or commit them).
- If the folder is **not** a git repo (`fatal: not a git repository`), go to §2B and use the bundle —
  it is the cleanest way to turn a plain folder into a clone.

```text
git pull origin main
```

Then continue to §3.

---

## 2B. Route B — offline bundle (no GitHub needed)

On **your** computer, inside the project:

```text
git bundle create "%USERPROFILE%\Desktop\rewear-sync.bundle" --all
```

One file, roughly the size of `.git` (~27 MB). Copy it to a USB stick or Google Drive.

On **her** computer, put the bundle somewhere simple (e.g. `C:\Users\<her>\Downloads`) and:

```text
mkdir C:\Users\%USERNAME%\Downloads\ReWear
```

```text
git clone C:\Users\%USERNAME%\Downloads\rewear-sync.bundle C:\Users\%USERNAME%\Downloads\ReWear\rewear
```

That creates a normal clone with the full history. Check it:

```text
cd /d C:\Users\%USERNAME%\Downloads\ReWear\rewear
```

```text
git log --oneline -3
```

She should see the same three commit messages you see.

**If her existing folder is already a git repo of the same project**, she can pull the bundle into it
instead of cloning:

```text
git pull C:\Users\%USERNAME%\Downloads\rewear-sync.bundle main
```

### Shortcut: the helper script

`make-sync-bundle.cmd` (in this workspace) does §1's check and §2B's export in one step:

```text
make-sync-bundle.cmd "C:\Users\siman\Downloads\ReWear\rewear"
```

It warns if anything is uncommitted, writes `%USERPROFILE%\Desktop\rewear-sync.bundle`, and verifies
the bundle before telling you it is safe to hand over.

---

## 2C. Other no-GitHub routes

### C1. Shared folder over your LAN (both laptops on the same Wi-Fi)

Fastest when you are in the same room. On **your** computer, share the project folder:
right-click `rewear` → *Properties* → *Sharing* → *Advanced Sharing* → tick *Share this folder* →
permissions: *Everyone* read. Then in her cmd:

```text
git clone \\KANTA-PC\rewear C:\Users\%USERNAME%\Downloads\ReWear\rewear
```

Her clone remembers that path as `origin`, so later updates are just:

```text
git pull
```

Caveat: this needs file sharing enabled and both machines on the same network. If Windows blocks it
(firewall / "network discovery off"), fall back to C2 — the bundle.

### C2. USB stick

Copy `.git` **as a folder** onto the stick, or better, the bundle from §2B (a single 19 MB file, far
fewer failure points than a folder tree). Then clone/pull as in §2B.

> Do not put your live project folder inside a syncing folder (Google Drive, OneDrive, Dropbox) and
> work in it from two machines — the sync client will eventually corrupt `.git`. Sync the **bundle
> file**, not the repository.

### C3. A zip with no history — last resort

If she cannot use git at all, `git archive` produces a clean zip of exactly the tracked files (no
`node_modules`, no `dist`, no `.env`, nothing ignored):

```text
git archive --format=zip -o "%USERPROFILE%\Desktop\rewear-src.zip" HEAD
```

She extracts it over a **fresh** folder and follows §3, **except** she cannot `git pull` later — every
future change means another zip. Use this only for a one-off handover; the bundle is the same effort
and keeps the history.

---

## 2D. The single `.mjs` installer you already have

`scripts/build-installer.mjs` builds `ReWear-complete-project.mjs`: the whole project base64-packed
into one runnable Node file. It is documented in `docs/BUILD-INSTALLER.md`.

Build it (from the project root, ~20 s, needs ~1 GB of free RAM):

```text
node scripts\build-installer.mjs
```

Expected: `payload 3xx files, 17.6 MB zipped` → `installer ReWear-complete-project.mjs (~24 MB)`.

Verify before sending:

```text
node --check ReWear-complete-project.mjs
```

```text
node ReWear-complete-project.mjs --help
```

Optional dry run into a throwaway folder:

```text
node ReWear-complete-project.mjs --prepare --demo --yes --dir C:\Temp\rewear-test
```

On **her** computer (Node.js 20+, nothing else):

```text
node ReWear-complete-project.mjs --demo
```

or full stack against her Postgres:

```text
node ReWear-complete-project.mjs --database-url "postgresql://postgres:PASSWORD@localhost:5432/rewear?schema=public"
```

It unpacks, runs `npm ci` in both halves, `prisma generate` + `migrate deploy`, builds the frontend and
the API, then serves on `http://localhost:5000`. `node_modules`, `dist`, `.git`, `.env*` and
`uploads/` are excluded from the payload.

**Difference from the bundle:** the installer snapshots the **working tree**, so uncommitted work is
included — no commit needed. It also carries **no git history**, and it unpacks over a folder rather
than merging, so her copy cannot pull updates afterwards; every future change means rebuilding and
resending the whole ~24 MB file.

| | git bundle (2B) | `.mjs` installer (2D) |
| --- | --- | --- |
| Needs git on her machine | yes | **no**, only Node 20+ |
| Size | ~19 MB | ~24 MB |
| History / `git pull` later | **yes** | no |
| Merges with her own edits | yes | no — it overwrites |
| Runs the setup for her | no | **yes** (npm ci, prisma, build, serve) |
| Good for | teamwork, ongoing changes | a one-off demo or a grader's machine |

Use the bundle for the project itself, and keep the `.mjs` as the "runs anywhere in one file" artifact
for the showcase.

---

## 2E. Updating a project she already unpacked from an older `.mjs`

The installer **unpacks over** a folder: every file in the payload is written, matching paths are
overwritten, and — importantly — **files that exist only in her old copy are left behind**. It also
rewrites `backend/.env` (new `AUTH_SECRET`, and `DATABASE_URL` from `--database-url` or the prompt) and
re-runs the seed.

So there are two ways, and the first one is much safer.

### E1. Unpack into a NEW folder (recommended)

Keeps the old copy as a fallback and guarantees no stale files from the previous version:

```text
cd /d %USERPROFILE%\Downloads
```

```text
node ReWear-complete-project.mjs --dir C:\Users\%USERNAME%\Downloads\ReWear\rewear-new --database-url "postgresql://postgres:HER_PASSWORD@localhost:5432/rewear?schema=public"
```

It unpacks, `npm ci` in both halves, writes `backend\.env`, applies migrations, seeds, builds the
frontend, compiles the API and serves on `http://localhost:5000`.

Her PostgreSQL database is untouched apart from the new migrations, so existing rows stay. Once she is
happy with the new folder, she can delete the old one (or keep it, renamed).

Add `--prepare` to stop before starting the server, so she can start it herself later.

### E2. Unpack in place with `--force`

Faster (reuses the folder) but leaves orphans, so only do this if she does not care about a leftover
file or two:

```text
node ReWear-complete-project.mjs --dir C:\Users\%USERNAME%\Downloads\ReWear\rewear --force --database-url "postgresql://postgres:HER_PASSWORD@localhost:5432/rewear?schema=public"
```

Then clean up the known leftovers of the pre-cash-on-delivery build, which this project no longer has:

```text
cd /d C:\Users\%USERNAME%\Downloads\ReWear\rewear
```

```text
dir /b backend\src\services\payment*.ts backend\src\controllers\payment*.ts src\services\payment*.ts 2>nul
```

If any are listed, delete them (`del backend\src\services\payment.service.ts` etc.) — E1 avoids this
entirely.

### E3. Prove she has the new code

```text
findstr /c:"closeRef" src\components\common\Modal.tsx
```

```text
findstr /c:"onePerSlot" src\lib\outfit-slots.ts
```

Both must print lines. Then in the app: **Edit item** → type a word without clicking; generate an
outfit → only one bottom half.

---

## 3. On her machine — finish the setup

A clone is source only. The pieces that make it run were deliberately never committed. In the project
folder:

### 3.1 Install the packages (both halves)

```text
npm ci
```

```text
cd backend
```

```text
npm ci
```

### 3.2 Create the environment files

```text
copy .env.example .env
```

```text
copy backend\.env.example backend\.env
```

Open both in Notepad and fill the values. Minimum for local use:

| File | Variable | What to put |
| --- | --- | --- |
| `backend\.env` | `DATABASE_URL` | `postgresql://postgres:<password>@localhost:5432/rewear?schema=public` |
| `backend\.env` | `AUTH_SECRET` | any long random string |
| `backend\.env` | `PORT` | `5000` |
| `.env` | `VITE_API_BASE_URL` | `/api` (so the app talks to the backend through the proxy) |

`OPENAI_API_KEY` / `GEMINI_API_KEY` are optional — without them the app runs its clearly-labelled
heuristic fallback, which is what the demo uses anyway.

> Her Postgres password is not your Postgres password. Do not copy your `.env` files to her machine;
> copy the *values list*, not the values. Same for API keys.

### 3.3 Set up the database

Make sure PostgreSQL is running, then:

```text
.\node_modules\.bin\prisma.cmd generate
```

```text
.\node_modules\.bin\prisma.cmd migrate deploy
```

```text
npm run seed
```

`migrate deploy` applies all five migrations, including `5_delivery_cod` (the cash-on-delivery work).
`npm run seed` loads the demo wardrobe, listings and accounts.

### 3.4 Build the frontend — **do not skip this**

She will browse `http://localhost:5000`, and that URL serves the **built** bundle from `dist/`, not
your source files. A clone without a build shows an empty or stale app.

```text
cd ..
```

```text
npm run build
```

Then build the backend:

```text
cd backend
```

```text
npm run build
```

### 3.5 Run it

```text
npm run dev
```

Open **http://localhost:5000** and sign in with the demo account button on the login page.

### 3.6 Prove it works

```text
npm test
```

from the project root expects **24 files / 120 tests** passing (they need no database). Then, in the
app: open a wardrobe item → **Edit item** → type a whole word without clicking (the dialog focus fix),
and check that a generated outfit has only one bottom half (the outfit-slot fix).

---

## 4. What must never be copied between machines

| Path | Why |
| --- | --- |
| `node_modules/` (both root and `backend/`) | compiled against the other machine's OS; always `npm ci` |
| `dist/` | stale build output; `npm run build` instead |
| `.env`, `backend\.env` | database passwords and API keys are per-machine |
| `backend/uploads/` | her local uploads are hers; the seeded images under `backend/public/seed/` **are** in git |
| `.git` from a zip | a zip has no history — that is exactly what the bundle avoids |

Everything else — `src/`, `backend/src/`, `backend/prisma/`, `tests/`, `docs/` — is in git and
arrives by itself.

---

## 5. If something goes wrong

| Symptom | Cause and fix |
| --- | --- |
| `fatal: not a git repository` in her folder | It is a plain copy. Clone the bundle (§2B) into a new folder, copy her `.env` files over, then delete the old folder |
| `P1001: Can't reach database server` | PostgreSQL is not running, or `DATABASE_URL` has the wrong password/port |
| `P1012` mentioning `url` | A global Prisma 7 is being used — always call `.\node_modules\.bin\prisma.cmd` |
| App loads but every request 500s | No frontend build, or `.env` missing `VITE_API_BASE_URL=/api` — redo §3.4 |
| App is stale after she edits code | She is on `:5000`; run `npm run build` then `Ctrl+Shift+R` |
| `git pull` says "refusing to merge unrelated histories" | Her folder came from a zip, not a clone. Clone fresh from the bundle instead of pulling |
| Bundle clone says "not a git bundle" | The bundle was made before you committed; redo §1 then `git bundle create … --all` |

---

## 6. For the rest of the project

From now on, keep one source of truth: **push to `main` after every session**, and she pulls before
starting work. That also turns on the CI you already documented (`.github/workflows/ci.yml` runs
typecheck, tests and build on every push), which is a good thing to be able to show at the 19 December
showcase: a green run per commit, on a clean machine.
