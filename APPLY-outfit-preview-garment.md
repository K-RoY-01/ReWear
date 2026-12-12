# Applying `rewear-outfit-preview-garment.zip`

**What it adds:** a garment you analysed but never saved can be styled against your existing wardrobe
— preview-only, never written to the wardrobe, and never saveable as an outfit until it is saved for
real. Commit `cd692db`.

- **No new npm dependencies.** Uses only what the project already has (`react-router`'s
  `useSearchParams`, `lucide-react`, `zod`).
- **No database migration.** No Prisma schema change, so `prisma migrate` is not needed.
- **No new environment variables.** Demo mode (no backend) still works.
- **11 files, full-file replacements** (not patches). All paths are relative to the project root.

---

## 0. Before you start

Check where you are and keep a way back:

```bash
cd /path/to/rewear
git status                 # want: clean working tree
git log --oneline -1       # should be 71a7303 (the email-save commit) or later
git switch -c feature/outfit-preview-garment     # work on a branch
```

> The zip ships **whole files**, so it assumes everything up to `71a7303` is already in your tree. If
> your local copy has diverged (uncommitted edits in those files), you will overwrite them. In that
> case either commit your work first, or `git diff` the two versions after unzipping.

---

## 1. Unzip over the project root

**macOS / Linux / Git Bash**

```bash
unzip -o rewear-outfit-preview-garment.zip -d .
```

**Windows PowerShell**

```powershell
Expand-Archive -Path .\rewear-outfit-preview-garment.zip -DestinationPath . -Force
```

Nothing needs to be moved afterwards — the archive already mirrors the repo layout
(`src/…`, `backend/src/…`, `tests/…`, `docs/…`, `README.md`).

---

## 2. Install / refresh dependencies

Only needed if `node_modules` is missing or stale. The feature adds **no** packages, so this is just a
sanity step:

```bash
npm ci                # frontend
cd backend && npm ci  # backend
```

Then confirm the Prisma client exists (it is required by the backend build):

```bash
cd backend
npx prisma generate
```

Use the **local** Prisma (`./node_modules/.bin/prisma`, v5.22) — a globally-installed Prisma 7 rejects
`url` inside `datasource`.

---

## 3. Verify before running the app

```bash
# frontend, from the project root
npm run typecheck                       # tsc --noEmit -p tsconfig.app.json
npx vitest run tests/outfit-pending-item.test.ts   # the 6 new tests
npm test                                # full suite -> 21 files / 104 tests
npm run build                           # tsc -b && vite build

# backend
cd backend
npm run typecheck
npm run build
```

Expected: **21 test files / 104 tests passing** (it was 20 / 98 before). If you see 20 / 98, the new
test file did not land — re-check that `tests/outfit-pending-item.test.ts` exists.

---

## 4. Run it

```bash
# terminal 1
cd backend && npm run dev        # http://localhost:5000  ->  curl http://localhost:5000/api/health

# terminal 2
npm run dev                      # Vite, http://localhost:5173
```

Backend database (only if you use Postgres rather than demo mode): nothing to migrate. If you ever
reset, `npm run db:reset` inside `backend` re-seeds.

---

## 5. Walk through the feature

1. Sign in — demo account **`rahim@rewear.app` / `rewear123`** (screenshot account: Kanta Roy /
   `ayesha@rewear.app`).
2. Go to **`/app/analyzer`** and upload a garment photo, then confirm the analysis.
3. On the result page (`/app/analyzer/result`) scroll to the new card
   **“Not sure about this one?”** → click **“Preview outfits with this item”**.
4. You land on `/app/outfits?preview=1` with the forest-tinted banner *“Styling a garment that is not
   in your wardrobe yet”*, a **Not saved** badge, and **Review & save it** / **Remove** actions. The
   garment is already selected and one recommendation is generated automatically.
5. Check that **every** returned outfit contains that garment, and that clicking an outfit shows its
   **Save** button disabled.
6. Open an outfit detail — **Save** is replaced by an explanation that the look includes a garment not
   in the wardrobe yet.
7. Click **Remove** → the garment leaves the selection, the banner disappears, and normal
   wardrobe-only recommendations work again (Save enabled).
8. Visit **`/app/wardrobe`** — the previewed garment must **not** be there.

Also worth confirming directly against the API that the guard is real, not just hidden in the UI:

```bash
# a preview outfit cannot be saved
curl -X POST http://localhost:5000/api/ai/outfits \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"itemIds":["pending:abc"],"name":"Test"}'      # -> 400, refusal message
```

---

## 6. What each file changed

| File | Why it changed |
| --- | --- |
| `src/types/index.ts` | `PENDING_ITEM_PREFIX = 'pending:'`, `isPendingItemId()`, `OutfitCandidate`, `OutfitPreferences.extraItems?` |
| `backend/src/types/api.ts` | Mirrors `OutfitCandidate` + `extraItems` so both sides agree |
| `src/services/outfit.service.ts` | Exports `asWardrobeItem()`, merges pending items into the request, guards unknown ids, refuses to save a preview outfit |
| `backend/src/validators/outfit.validators.ts` | `outfitCandidateSchema`, `extraItems.max(3)`, requires the `pending:` prefix |
| `backend/src/services/outfit.service.ts` | Pending mapping, `selectableIds` gate (owned + pending), save refusal |
| `src/features/clothing-analysis/AnalyzerResultPage.tsx` | “Preview outfits with this item” CTA — writes the draft, navigates to `?preview=1` |
| `src/features/outfit-recommender/OutfitRecommenderPage.tsx` | Preview mode: banner, auto-select + one-shot auto-generate, `extraItems` on the request, per-card Save disabled |
| `src/features/outfit-recommender/OutfitDetailPage.tsx` | Renders preview items from `location.state`, hides Save with an explanation |
| `tests/outfit-pending-item.test.ts` | The 6 new tests |
| `docs/TESTING.md`, `README.md` | Test counts (21 / 104) + a §6.2 subsection describing the flow |

---

## 7. Roll back

```bash
git checkout -- .          # discard the unzipped changes
# or, if you committed them
git reset --hard 71a7303
```

The feature is additive: removing it restores exactly the previous behaviour, and no database state
was touched, so there is nothing to undo in Postgres.
