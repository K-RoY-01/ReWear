# Managing this project on GitHub

This repository holds **both applications**:

| Path | What it is |
| --- | --- |
| `/` | React + TypeScript frontend (Vite) |
| `/backend` | Express + Prisma + PostgreSQL API |

Two workflows are already prepared:

- `.github/workflows/ci.yml` — typecheck, tests and build for **both** apps on every push and pull
  request, with a real PostgreSQL service for the backend integration tests.
- `.github/workflows/deploy-pages.yml` — publishes the frontend to GitHub Pages in **demo mode**.

Nothing needs to be configured before the first push.

---

## 1. First push

The working copy already contains a git repository on branch `main` with real history — do **not**
run `git init` again.

```bash
# create an EMPTY repo on github.com first (no README, no .gitignore, no licence)
git remote add origin https://github.com/<your-username>/rewear.git
git branch -M main
git push -u origin main
```

If you received the project **without** the `.git` folder (e.g. unzipped), initialise fresh:

```bash
git init
git branch -M main
git add -A
git commit -m "chore: initial commit — ReWear circular fashion platform"
git remote add origin https://github.com/<your-username>/rewear.git
git push -u origin main
```

### Authentication

GitHub does not accept account passwords on the command line.

| Option | How |
| --- | --- |
| **Personal access token** (simplest) | Settings → Developer settings → Personal access tokens → Tokens (classic) → scope `repo` → paste as the **password** |
| **SSH** (best for daily use) | `ssh-keygen -t ed25519 -C "you@example.com"`, add `~/.ssh/id_ed25519.pub` under Settings → SSH and GPG keys, use `git@github.com:<user>/rewear.git` |
| **GitHub CLI** | `gh auth login`, then `gh repo create rewear --public --source=. --push` |

---

## 2. What is (and is not) committed

Tracked: the frontend (`src/`, `public/`, configs), the API (`backend/src/`, `backend/prisma/`,
`backend/tests/`, `backend/public/seed/`), docs, workflows and both lockfiles.

Ignored:

| Ignored | Why |
| --- | --- |
| `node_modules/`, `dist/` | Reinstallable / rebuildable |
| **`.env`, `.env.*`** | **Secrets** — `DATABASE_URL`, `AUTH_SECRET`, `OPENAI_API_KEY`, Cloudinary keys |
| `backend/uploads/` | User-uploaded images; mount a volume in production |
| `.arena/`, `.cache/`, `*.zip` | Local scratch |

`backend/.env.example` and `.env.example` document every variable **without values**.

Verify before making the repo public:

```bash
git status --short                                  # should be empty
git ls-files | grep -E "node_modules|^\.env$|dist/|uploads/"   # must print nothing
git ls-files | grep -c ""                           # file count
```

> **Secrets rule.** The OpenAI key and database URL belong to the API only. The frontend uses `VITE_*`
> variables, which are compiled into the bundle and public by definition — never put a secret there.
> GitHub also blocks pushes containing recognised keys.

---

## 3. Day-to-day workflow

```bash
git switch main && git pull --prune
git switch -c feat/outfit-replace-item        # short-lived branch

# ... edit code ...

# Frontend
npm run typecheck && npm test && npm run build

# Backend
cd backend && npm run typecheck && npm test && cd ..

git add -A
git commit -m "feat(outfits): allow replacing a single item in a recommendation"
git push -u origin feat/outfit-replace-item   # then open a Pull Request
```

On GitHub: **Compare & pull request** → wait for both checks to pass (**Frontend — typecheck, test,
build** and **API — typecheck and integration tests**) → **Squash and merge** → **Delete branch**.

```bash
git switch main && git pull --prune
```

Commit prefixes: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `test:`, `a11y:`.

### When you change the database schema

```bash
cd backend
# edit prisma/schema.prisma, then:
npx prisma migrate dev --name add_gift_notes   # creates prisma/migrations/<timestamp>_add_gift_notes
git add prisma/schema.prisma prisma/migrations
git commit -m "feat(db): add gift notes to listings"
```

Migrations are **code**: commit them. Never edit a migration that has already been pushed — add a
new one. Production applies them with `npx prisma migrate deploy`.

---

## 4. Deploying

### 4a. Frontend on GitHub Pages (free, no backend needed)

1. Push to `main`.
2. Repo → **Settings → Pages → Source: GitHub Actions**.
3. The **Deploy to GitHub Pages** workflow publishes to
   `https://<your-username>.github.io/rewear/`.

The published site runs in **demo mode** (seeded data in `localStorage`, clearly labelled), because no
`VITE_API_BASE_URL` is set at build time. That is a deliberate choice: a static host cannot run the
Express API, and demo mode is honest about what it is.

The workflow handles the two things that normally break a Vite SPA on Pages: it builds with
`--base="/<repo-name>/"` (the router reads `import.meta.env.BASE_URL`), and it copies `index.html` to
`404.html` so deep links survive a hard refresh.

### 4b. The API (needed for real accounts and real data)

The API needs a Node host and a PostgreSQL database. Render, Railway, Fly.io and Azure App Service all
work; the steps are the same shape.

1. **Create a PostgreSQL database** and copy its connection string.
2. **Create the web service** from this repository:
   - Root directory: `backend`
   - Build: `npm ci && npx prisma generate && npm run build`
   - Start: `npm start`
3. **Set environment variables** (never commit these):

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | your database connection string |
   | `AUTH_SECRET` | 32+ random bytes: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
   | `NODE_ENV` | `production` |
   | `CORS_ORIGIN` | the frontend origin, e.g. `https://<user>.github.io` |
   | `FRAME_ANCESTORS` | same origin(s) as above |
   | `OPENAI_API_KEY` | optional — without it the labelled sample engine is used |
   | `CLOUDINARY_*` | optional — without them uploads go to local disk |

4. **Run migrations** once: `npx prisma migrate deploy` (a release/pre-deploy command).
5. **Point the frontend at it**: GitHub → Settings → Secrets and variables → Actions → **Variables** →
   add `VITE_API_BASE_URL = https://<your-api-host>/api`, then uncomment the `env:` block in
   `deploy-pages.yml`:

   ```yaml
         - name: Build with repository base path
           run: npm run build -- --base="/${GITHUB_REPOSITORY#*/}/"
           env:
             VITE_API_BASE_URL: ${{ vars.VITE_API_BASE_URL }}
   ```

   Because `VITE_*` values are baked in at build time, changing one requires a re-deploy.
6. Check `https://<your-api-host>/api/health` — it reports the true integration modes:

   ```json
   { "status": "ok", "database": "connected", "ai": "openai:gpt-4o-mini", "storage": "local-disk" }
   ```

Full detail — reverse proxy, uploads, security checklist — is in [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## 5. Repository settings worth turning on

| Where | Setting | Why |
| --- | --- | --- |
| Settings → General | Description + topics (`react`, `typescript`, `express`, `prisma`, `postgresql`, `circular-fashion`, `sdg12`) | Discoverability |
| Settings → Branches | Rule for `main`: require a PR, require both CI checks, no force-push | Keeps `main` green |
| Settings → Actions → General | Workflow permissions: *Read repository contents* | Least privilege |
| Settings → Code security | Dependabot alerts + security updates | Dependency hygiene |
| Settings → Secrets and variables → Actions | Secrets for deploy credentials; **Variables** for `VITE_API_BASE_URL` | Never put secrets in code |

---

## 6. Common situations

| Situation | Command |
| --- | --- |
| Undo an unstaged edit | `git restore <file>` |
| Unstage a file | `git restore --staged <file>` |
| Amend the last message (not yet pushed) | `git commit --amend -m "new message"` |
| See what changed | `git status`, `git diff`, `git log --oneline --graph` |
| **Committed a secret** | **Rotate the key first**, then `git rm --cached backend/.env`, commit; purge history with `git filter-repo` if it was pushed |
| Local `.env` keeps showing as untracked | It is ignored — check with `git check-ignore -v backend/.env` |
| CI fails on the backend job | Usually the Postgres service or a missing migration; run `npm test` in `backend/` locally against `rewear_test` |
| Drop local changes after a conflict spiral | `git reset --hard origin/main` (destroys uncommitted work) |
| Recover a lost commit | `git reflog` → `git switch -c rescue <sha>` |

---

## 7. Checklist before submitting or sharing

- [ ] `npm ci && npm run build` succeeds from a clean clone (frontend)
- [ ] `cd backend && npm ci && npm test` succeeds (needs PostgreSQL)
- [ ] Both CI checks are green on `main`
- [ ] `git ls-files | grep -E "node_modules|\.env$|dist/|uploads/"` prints nothing
- [ ] `README.md` screenshot links resolve (`docs/screenshots/`)
- [ ] The deployed demo says "demo mode" where it uses local data
- [ ] If the live API is public, `GET /api/health` reports honest integration modes
