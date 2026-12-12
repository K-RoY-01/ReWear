# Contributing / working on ReWear

## Branches

`main` is always green (CI runs typecheck + build on every push and PR). Work on short-lived
branches and merge through a pull request:

```bash
git switch main && git pull
git switch -c feat/wardrobe-filters
# ... work ...
git add -A && git commit -m "feat(wardrobe): add fabric filter"
git push -u origin feat/wardrobe-filters
```

Commit messages follow Conventional Commits: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`,
`test:`, `a11y:`. Keep the subject under ~72 characters, imperative mood.

## Before every commit

```bash
npm run typecheck     # must report 0 errors
npm run build         # must succeed
```

If you touched files under `src/`, run the formatter once so diffs stay small:

```bash
npx prettier --write "src/**/*.{ts,tsx,css}"
```

## Rules that are easy to break

- **Never commit secrets.** Only `VITE_*` variables belong in the frontend and all of them are
  public by definition. Server keys (OpenAI, database, Cloudinary API secret) live in the backend
  repo's environment, never here. `.env` is gitignored; `.env.example` is the template.
- **Never call an AI provider from the browser.** All analysis/recommendation goes through
  `clothingAnalysisService` / `outfitService` → your backend.
- **Every loading, empty, error and success state must exist** for a new screen — use the shared
  components in `src/components/common/States.tsx`.
- **Do not invent environmental figures.** Without a documented, citable method, show activity
  counts. Any estimate must be labelled as an estimate and cite its source.
- **Demo data must stay internally consistent.** If you change the seed, bump
  `DEMO_DB_VERSION` in `src/mocks/seed.ts` and `storageKey` in `src/constants/config.ts` so stale
  browser data is discarded instead of breaking the UI.
- **Accessibility is not optional:** label every input, keep visible focus rings, use semantic
  HTML, announce status changes with text as well as colour, and trap focus in dialogs.

## Project layout

`src/features/<area>/` holds the screens; `src/services/` holds all data access (demo adapter +
HTTP adapter behind one interface); `src/components/common/` holds the reusable kit; `src/lib/`
holds cross-cutting helpers (validation schemas, storage, API client). Add new domain calls to a
service, never directly inside a component.
