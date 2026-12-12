# Repository maintenance and submission guide

How the three items your faculty listed are satisfied in this repository, in the order they should be
done. Every command is written for **cmd** on your machine, one command per block — paste one line,
press Enter, wait for the prompt to come back, then paste the next.

Repository: `https://github.com/K-RoY-01/ReWear.git`
Local working copy: `C:\Users\siman\Downloads\ReWear\rewear`

---

## 0. Where you actually stand, as of 5 November 2026

I inspected the GitHub repository before writing this. This is what it contains:

| Check | Current state | What the faculty expects |
| --- | --- | --- |
| Commits on `main` | **1** — only `Initial commit`, 31 Oct 2026 | Consistent history, meaningful messages |
| Branches | **1** (`main`) | Branches and PRs where appropriate |
| Code files | **None** — only `README.md` | The actual project |
| Issues | **0** | Issues / project board in use |
| Pull requests | **0** | Review trail |
| Actions runs | **None** — no `.github/workflows` present | Tests run and pass on GitHub |
| Releases / tags | 0 | optional |
| Contributors | 1 (`K-RoY-01`) | Contribution history |

So the position is simple and slightly urgent: **the project exists on your computer and almost
nothing of it exists on GitHub.** All three criteria are currently unmet, and none of them can be met
by adding paperwork — the code, the tests and the history have to be pushed first. That is Step 1, and
it is worth doing this week, not next week.

The good news is that the work itself is done: 331 tracked files, 102 automated tests, CI already
written, and the documentation set is complete. This is a delivery problem, not a development problem.

---

## 1. Prerequisites, once

### 1.1 Confirm git is installed

```
git --version
```

Expect something like `git version 2.4x.windows.1`. If you get *not recognised*, install Git for
Windows from `https://git-scm.com/download/win` and reopen the terminal.

### 1.2 Set your identity — this decides whether commits count for you

Right now every commit in the local repository is authored as `ReWear Dev <dev@rewear.app>`. GitHub
attributes a commit to an account by **e-mail address**, so none of those commits appear on your
contribution graph, and a faculty member looking at *Insights → Contributors* sees an unattributed
blob. Fix it before the first push.

```
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```
git config user.name "K-RoY-01"
```

```
git config user.email "350631528+K-RoY-01@users.noreply.github.com"
```

That address is the GitHub *no-reply* address for your account (your numeric id is in your avatar
URL), so commits are attributed to you without publishing a personal e-mail.

### 1.3 Make the existing history yours

Twenty commits already exist locally. This rewrites their author to the identity above, which is
correct for a solo repository and takes a second:

```
git rebase -r --root --exec "git commit --amend --no-edit --reset-author"
```

Do **not** run this if a teammate authored some of those commits — it would erase their attribution.
In that case skip it and let the faculty see the original authorship, which is more honest.

### 1.4 Check what is about to be published

```
git status
```

Two things must be true: `nothing to commit, working tree clean`, and **no** `.env` file in the list.
`.gitignore` already excludes `node_modules/`, `dist/`, `.env*`, `*.zip`, `uploads/` and the 24 MB
generated installer, so the published tree is 19.3 MB of source, tests, documents and screenshots —
well inside GitHub's limits.

If `.env` ever appears as untracked-but-added, stop and run `git rm --cached .env`.

---

## 2. Step 1 — put the real project on GitHub (this week)

First, confirm you are in an existing repository — expect a commit count of 20-ish:

```
git rev-parse --is-inside-work-tree
```

If that reports *not a git repository*, create one and commit the project in one go, then continue:

```
git init
```

```
git add -A
```

```
git commit -m "chore: import ReWear v1.0 source, tests and documentation"
```

The remote already has one commit, so this push must replace it. Your local history is the true
history; the remote stub is not.

```
git remote add origin https://github.com/K-RoY-01/ReWear.git
```

If that reports *remote origin already exists*, run this instead:

```
git remote set-url origin https://github.com/K-RoY-01/ReWear.git
```

```
git branch -M main
```

```
git push -u origin main --force
```

**Authentication.** A browser window opens (Git Credential Manager) — sign in as `K-RoY-01` and
approve. If it instead asks for a username and password in the terminal, the password field needs a
Personal Access Token: GitHub → *Settings → Developer settings → Personal access tokens → Tokens
(classic) → Generate new token*, scope **`repo`**, then paste the token as the password. You only do
this once; it is cached.

`--force` is deliberate: it replaces the single `Initial commit`. Everything after this point is
normal, non-destructive pushing.

### 2.1 Verify — this is the part people skip

Open `https://github.com/K-RoY-01/ReWear` and confirm:

- [ ] The file list shows `backend/`, `src/`, `docs/`, `.github/`, `README.md`, `CONTRIBUTING.md`.
- [ ] **Insights → Contributors** shows you, with ~21 commits spread over dates.
- [ ] **Actions** tab shows a workflow called **CI** running (it starts automatically on push).
- [ ] The CI run finishes with two green jobs: *Frontend — typecheck, test, build* and
      *API — typecheck and integration tests*.

If the run is red, open the failing job → failing step and read the last 30 lines; the guide's
troubleshooting section at the end covers the three realistic causes.

### 2.2 Decide about the Pages deployment

`.github/workflows/deploy-pages.yml` publishes the interface to
`https://kanta-01.github.io/ReWear/` on every push to `main`. It is a strong thing to show a faculty
member — a live URL — but it fails until Pages is switched on. Either:

**Enable it:** repository → *Settings → Pages → Build and deployment → Source = **GitHub Actions***.

or

**Park it:** *Actions* tab → *Deploy to GitHub Pages* in the left column → *⋯* → **Disable workflow**,
so a red cross never appears on your commit list.

---

## 3. Step 2 — Item 1: weekly project update

The mechanism is already in the repository:

- `docs/weekly/README.md` — the rules and the index of every update
- `docs/weekly/TEMPLATE.md` — the five sections to fill
- `docs/weekly/week-01.md` — this week's update, written and ready to commit
- `.github/ISSUE_TEMPLATE/weekly-update.md` — the issue form with the same content

So each week you do the same six commands, then a few clicks. Do them on the last day of the week.

```
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```
git switch main
```

```
git pull
```

```
git switch -c docs/week-01-update
```

Create `docs\weekly\week-01.md` by copying the template (in cmd, `copy` works):

```
copy docs\weekly\TEMPLATE.md docs\weekly\week-01.md
```

Fill it in — the first one is already written for you, so for this week just edit it if anything
changed. Then:

```
git add docs/weekly/week-01.md docs/weekly/README.md
```

```
git commit -m "docs(weekly): add week 01 project update"
```

```
git push -u origin docs/week-01-update
```

GitHub prints a *Create a pull request* link for the branch — open it, press **Create pull request**,
wait for CI to go green, then **Squash and merge**. Finally bring your local `main` up to date:

```
git switch main
```

```
git pull
```

Then the issue, so the update also appears on the board: repository → **Issues → New issue → Weekly
project update** → title `Week 01 — SRS completed and repository maintenance set up` → paste the same
body → **Submit new issue**.

**Naming, once and for all:** branch `docs/week-NN-update`, file `docs/weekly/week-NN.md`, issue
`Week NN — <theme>`, label `weekly-update`. Keep that pattern for every week; consistency is what a
marker reads as discipline.

---

## 4. Step 3 — Item 2: repository maintenance

### 4.1 Commit discipline

One logical change per commit, imperative subject under ~72 characters, prefixed with a type. The
convention is already documented in `CONTRIBUTING.md`, so the repository itself shows the rule.

| Instead of | Write |
| --- | --- |
| `update` | `feat(wardrobe): add colour-family filter` |
| `fix bug` | `fix(auth): recover session after OAuth redirect` |
| `tests` | `test(marketplace): cover request cancel transition` |
| `final` | `docs(srs): correct SCORE_MAX to 228 in §4.7` |
| `changes` | `refactor(api): extract ownership guard` |

Types in use: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `a11y`.

Rule of thumb you can hold to: **commit every working session, not every week.** A weekly commit that
adds 4,000 lines reads as a dump; five commits of 300 lines each read as work. The contribution graph
shows days, and gaps are visible.

### 4.2 Branches and pull requests

Never work on `main` for anything bigger than a typo:

```
git switch -c feat/marketplace-transaction-tests
```

Work, then:

```
git add -A
```

```
git commit -m "test(marketplace): cover handed-over and completed transitions"
```

```
git push -u origin feat/marketplace-transaction-tests
```

Open the PR link, and the template you already have (`.github/PULL_REQUEST_TEMPLATE.md`) fills in the
description: what changed, why, which requirement it implements, and a verification checklist with
real numbers. Merge only when the checks are green, then delete the branch.

Aim for **one PR per meaningful unit** — roughly 2–3 a week. That is enough to show process without
manufacturing noise.

### 4.3 Issues and the project board

Create labels once — repository → **Issues → Labels → New label**:

`weekly-update` (blue) · `task` (green) · `bug` (red) · `docs` (grey) · `test` (purple) ·
`feat` (teal)

Then create the board: repository → **Projects → New project → Board**, name it `ReWear v1.0`, and add
five columns: **Backlog**, **This week**, **In progress**, **In review**, **Done**.

Then write the backlog. The fastest source is the SRS you just finished — one issue per feature group,
each carrying its requirement identifiers:

| Issue title | Label | Body should reference |
| --- | --- | --- |
| `Account and session hardening` | `feat` | FR-AUTH-05…FR-AUTH-18 |
| `Wardrobe filtering and wear history` | `feat` | FR-WARD-03…FR-WARD-09 |
| `Analysis review screen corrections` | `feat` | FR-ANLZ-08, FR-ANLZ-10 |
| `Marketplace transaction state machine` | `feat` | FR-MKT-07…FR-MKT-11 |
| `Score caps test coverage` | `test` | FR-SUST-02, BR-08 |
| `Mail transport for password reset` | `docs` | TBD-01 |
| `Uploads on ephemeral hosts` | `bug` | NFR-SAFE-06, TBD-05 |

Use **New issue → Task or feature** so the description, requirement and acceptance criteria sections
are always present. Move each card across the board as it progresses, and close issues from the PR
description with `Closes #12` — the link then shows in both directions.

If you prefer the command line, `gh` is faster for opening issues in bulk:

```
winget install --id GitHub.cli
```

```
gh auth login
```

Then, for example:

```
gh issue create --title "Marketplace transaction state machine" --body "Implements FR-MKT-07 to FR-MKT-11." --label feat
```

### 4.4 Documentation updates

Already in place and worth pointing the faculty at: `README.md`, `CONTRIBUTING.md`,
`docs/README.md` (an index of every document), `docs/RUNNING-LOCALLY.md`, `docs/DEPLOYMENT.md`,
`docs/GOOGLE-SIGN-IN.md`, `docs/TESTING.md`, `docs/PROJECT-REPORT.md` and `docs/srs/ReWear-SRS.docx`.

The habit that keeps this credible: **the same PR that changes behaviour changes the document that
describes it.** A docs-only PR every week that touches nothing else looks like what it is.

---

## 5. Step 4 — Item 3: software testing, visible on GitHub

Everything needed is already in the repository; there was simply nothing on GitHub for it to run.
`.github/workflows/ci.yml` does this on **every push to `main` and every pull request**:

**Frontend job** — `npm ci` → `npm run typecheck` → `npm test` (18 tests) → `npm run build`
**Backend job** — PostgreSQL 17 service container → `npm ci` → `prisma generate` →
`npm run typecheck` → `npm test` (84 tests, migrations applied to a fresh test database) →
`npm run build`

So the moment you push, the faculty's third requirement is satisfied by evidence rather than by claim.
Four things make that evidence easy to find:

1. **The badge** at the top of `README.md` mirrors the state of `main` and links to the runs.
2. **`docs/TESTING.md`** lists all 102 tests by file and by area, how to run them, and what CI does
   with them — so the suite can be assessed without reading source.
3. **The Actions tab** keeps every run: `https://github.com/K-RoY-01/ReWear/actions`. Each run expands
   to per-step output, and the *Tests* step prints Vitest's per-file results.
4. **Pull requests** show the same checks before merge, which is what "testing integrated into the
   workflow" means in practice.

Two rules that keep the green tick honest:

- **Never push a broken `main`.** Work on a branch; let CI run on the PR; merge only when it is green.
- **Never skip or delete a failing test to get green.** If a test is wrong, fix it in a commit that
  says so. A red run you explain is worth more than a green one that lies.

Optional, worth a few minutes once: repository → *Settings → Branches → Add branch protection rule* →
branch name `main` → tick **Require status checks to pass before merging** and select `Frontend —
typecheck, test, build` and `API — typecheck and integration tests`. From then on GitHub itself
enforces the rule, and the faculty can see the rule in the repository settings.

---

## 6. The weekly ritual, on one page

Do this every week and all three criteria take care of themselves.

**Monday**

```
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```
git switch main
```

```
git pull
```

```
git switch -c feat/<this-weeks-work>
```

Create or move the relevant issue to **In progress** on the board.

**During the week** — commit each working session:

```
git add -A
```

```
git commit -m "<type>(<area>): <what changed>"
```

**When the work is done** — push, open the PR, merge when green:

```
git push -u origin feat/<this-weeks-work>
```

**End of week** — the weekly update, as its own PR, plus the matching issue:

```
git switch main
```

```
git pull
```

```
git switch -c docs/week-NN-update
```

Write `docs/weekly/week-NN.md`, update the index table in `docs/weekly/README.md`, then:

```
git add docs/weekly
```

```
git commit -m "docs(weekly): add week NN project update"
```

```
git push -u origin docs/week-NN-update
```

Merge, create the issue, done. Ten minutes.

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Updates were rejected because the remote contains work you do not have` | Remote has the stub commit; history is unrelated | `git push -u origin main --force` (first push only) |
| `Authentication failed` on push | Password auth removed by GitHub | Use a Personal Access Token with `repo` scope, or let Git Credential Manager open the browser |
| `fatal: not a git repository` | Wrong directory | `cd /d C:\Users\siman\Downloads\ReWear\rewear` |
| Commits appear on GitHub but not on your contribution graph | Author e-mail differs from your account | Set the no-reply address from §1.2 and re-check *Insights → Contributors* |
| CI red on *Install dependencies* | Lockfile out of sync with `package.json` | Run `npm install` locally, commit the updated `package-lock.json` |
| CI red on backend *Integration tests* | A test needs a service or an env var the workflow does not provide | Read the failing test's last 30 lines; add the variable to the job's `env` block |
| `Detected X uncommitted changes` / large file warning | A build artefact got staged | `git rm --cached <file>`, confirm it is in `.gitignore` |
| A red cross from *Deploy to GitHub Pages* | Pages not enabled | Enable Pages, or disable that workflow (§2.2) |
| `npm`/`npx` blocked by "running scripts is disabled" | PowerShell execution policy | Use **cmd** for npm commands, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once |

---

## 8. What the faculty will click, in order

Worth knowing, because it is where the effort should go:

1. `README.md` — reads the badge (green?) and the first screen of content.
2. **Commits** — `https://github.com/K-RoY-01/ReWear/commits/main` — are messages meaningful, are
   dates spread out, is `main` green?
3. **Actions** — do the tests actually run, and do they pass?
4. **Pull requests** — is there a review trail with descriptions?
5. **Issues / Projects** — is work planned and tracked, and is there a weekly update per week?
6. **Insights → Contributors / Pulse** — is there a contribution history?
7. `docs/` — SRS, report, testing document, weekly updates.

Every one of those is either already prepared in this repository or is a ten-minute weekly habit. The
only step that cannot be deferred is the first push.
