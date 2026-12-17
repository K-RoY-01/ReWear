# CI troubleshooting

What the two workflows do, and what to check when one of them goes red.

There are two:

| Workflow | File | Runs on |
| --- | --- | --- |
| `CI` | `.github/workflows/ci.yml` | Every push to `main`, and every pull request against `main` |
| `Deploy to GitHub Pages` | `.github/workflows/deploy-pages.yml` | Every push to `main`, or manually from the Actions tab |

`CI` has two jobs that share nothing: `Frontend — typecheck, test, build` and `API — typecheck and
integration tests`. A red cross on a pull request tells you which job failed; the job name is the first
thing to read, because the two fail for completely different reasons.

## Frontend job

`npm ci` → `npm run typecheck` → `npm test` → `npm run build` → check that `dist/index.html` and
`dist/assets` exist.

**`npm ci` fails with "lockfile out of sync".**
The lockfile and `package.json` disagree, which usually means somebody edited `package.json` and did
not commit `package-lock.json`. Locally, run `npm install`, then commit the lockfile. Do not switch CI
to `npm install`: `npm ci` is what makes the run reproducible.

**`npm run typecheck` fails on a type that clearly exists.**
Run `npm run typecheck` locally before pushing. If it passes locally and fails in CI, you are almost
certainly looking at a stale local build cache rather than a CI problem: `rm -rf node_modules/.vite`,
or simply re-run the job.

**`npm test` passes locally and fails in CI, or the other way round.**
These are jsdom tests with no network and no database. Anything that reaches for `fetch`, `localStorage`
or a real API has to be mocked in the test. The common cause of a CI-only failure is a test that
depends on the machine's clock or locale; the runner is UTC.

**`npm test` cannot find `postcss` (or Tailwind) after a fresh clone.**
This reproduces when only `backend/node_modules` has been installed and the root has not. The frontend
build needs the root install. Run `npm install` at the repository root, not just in `backend/`.

**The build step passes but the "Verify the build output" step fails.**
That step exists because a green `npm run build` is not proof that a bundle appeared. If it fails,
`running build` produced nothing: read the build log above it, not this step.

## Backend job

`npm ci` → `npx prisma generate` → `npm run typecheck` → `npm test` → `npm run build`, all with
`working-directory: backend`, against a `postgres:17` service container.

**Every test fails at setup with a connection error.**
The tests do not create their own database. `backend/tests/global-setup.ts` applies migrations to
`TEST_DATABASE_URL` before anything runs, so a connection failure is a setup failure, not a test
failure. In CI that URL is the service container. Locally, you need a `rewear_test` database of your
own:

```bash
psql -U postgres -c "CREATE DATABASE rewear_test;"
```

**Typecheck fails on an enum member that exists in `schema.prisma`.**
The generated Prisma client is stale. CI runs `npx prisma generate` before typecheck for exactly this
reason; locally, run the same command. A renamed or added enum member that "does not exist" is almost
always this.

**`npx tsc` prints "This is not the tsc command you are looking for".**
There is a decoy package called `tsc` on npm. Use `npm run typecheck`, which resolves the local binary,
or `./node_modules/.bin/tsc -p tsconfig.json`.

**One suite fails and the rest pass, but only in CI.**
Backend files run one at a time because they share a database. A suite that passes alone and fails in
the full run is leaking state: it created something it did not clean up, or it assumed an empty
database. Give it its own users rather than assuming a clean slate.

**Tests fail with a missing `AUTH_SECRET`.**
The job sets one. If you added a new required environment variable to `backend/src/config/env.ts`, CI
needs it too, otherwise the server refuses to boot and every test in the file fails at import.

## The deploy workflow

**The site loads but every route except the home page 404s.**
The build must use the repository name as its base path. The workflow does that with
`npm run build -- --base="/${GITHUB_REPOSITORY#*/}/"`, and copies `index.html` to `404.html` so deep
links reach the SPA. If a route breaks, check that both lines are still in the workflow.

**Pages deploys fail with a permissions error.**
The workflow needs `pages: write` and `id-token: write`, and the repository needs
**Settings → Pages → Source = GitHub Actions**. Without both, the build succeeds and the deploy step
fails.

**The deployed site shows an old version.**
The Pages workflow only runs on `main`. A green preview on a pull request does not mean anything is
deployed; merge first.

**The deployed demo cannot sign in.**
It is demo mode by design: the build has no `VITE_API_BASE_URL`, so it runs against `localStorage` and
never calls an API. That is not a broken deployment, and no secret should be added to make it "work".

## Things that look like failures and are not

- **CRLF warnings on Windows.** `LF will be replaced by CRLF the next time Git touches it` is a line
  ending notice. Nothing is wrong.
- **A cancelled run.** CI cancels an older run when a newer push arrives on the same branch. Cancelled
  is not failed.
- **The `npm notice New major version of npm is available` line.** Noise.
- **`npx` downloading a package.** The first run prints install chatter before the command's own
  output.

## Before you push

Three commands, from the repository root, catch nearly everything above:

```bash
npm run typecheck && npm test
cd backend && npm run typecheck && npm test
```

If both pass locally, a red CI run is more likely to be configuration than code.
