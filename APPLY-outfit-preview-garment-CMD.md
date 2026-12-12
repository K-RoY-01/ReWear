# Installing through CMD (Windows Command Prompt)

Everything below is **cmd.exe** syntax — paste into a normal Command Prompt window. No PowerShell
required (one fallback command is noted, marked PS).

Two ways: **[A] the script** (does everything and stops on the first failure), or **[B] manual
commands** (same order, so you can see each step).

---

## A. The one-click script

1. Put **`install-outfit-preview-garment.cmd`** and **`rewear-outfit-preview-garment.zip`** in the
   same folder (e.g. your Downloads folder).
2. Open CMD there:

   ```cmd
   cd /d "%USERPROFILE%\Downloads"
   ```

3. Run it, pointing at your project root:

   ```cmd
   install-outfit-preview-garment.cmd rewear-outfit-preview-garment.zip "D:\Projects\rewear"
   ```

   If your project is the current folder you can drop the second argument entirely:

   ```cmd
   cd /d D:\Projects\rewear
   "%USERPROFILE%\Downloads\install-outfit-preview-garment.cmd" "%USERPROFILE%\Downloads\rewear-outfit-preview-garment.zip"
   ```

It will: check the folder really is ReWear → warn if the git tree is dirty → extract → assert all 11
files exist and each contains its expected marker → `npm ci` only where `node_modules` is missing →
`prisma generate` → both typechecks → the 6 new tests → the full suite → both builds. Any failure stops
it and prints the rollback command.

> I can't run `cmd.exe` here, so the script is reviewed but not executed — if it trips on something odd
> in your environment, use the manual steps in **B**, which are the same commands.

---

## B. Manual steps, in order

### 0. Go to the project and check the tree

```cmd
cd /d D:\Projects\rewear
git status
git log --oneline -1
```

`git log` should show `71a7303` (email-save fix) or newer. If `git status` lists modified files,
commit or stash them first — the zip replaces whole files.

```cmd
git switch -c feature/outfit-preview-garment
```

### 1. Extract over the project root

Windows 10 1803+ ships `tar`, which reads `.zip`:

```cmd
tar -xf "%USERPROFILE%\Downloads\rewear-outfit-preview-garment.zip" -C .
```

If `tar` is not found, use PowerShell once from CMD:

```cmd
powershell -command "Expand-Archive -Path '%USERPROFILE%\Downloads\rewear-outfit-preview-garment.zip' -DestinationPath '.' -Force"
```

Confirm the new files landed:

```cmd
dir src\types\index.ts src\services\outfit.service.ts tests\outfit-pending-item.test.ts
dir backend\src\validators\outfit.validators.ts
findstr /c:"PENDING_ITEM_PREFIX" src\types\index.ts
findstr /c:"Preview outfits with this item" src\features\clothing-analysis\AnalyzerResultPage.tsx
findstr /c:"selectableIds" backend\src\services\outfit.service.ts
```

Each `findstr` must print a matching line. If one prints nothing, that file did not overwrite.

### 2. Dependencies (nothing new is required)

```cmd
npm ci
cd backend
npm ci
```

### 3. Prisma client

Use the **local** Prisma (v5.22). A globally-installed Prisma 7 rejects `url` in `datasource`:

```cmd
.\node_modules\.bin\prisma.cmd generate
```

No migration — this feature touches no database table.

### 4. Backend checks

```cmd
npm run typecheck
npm run build
cd ..
```

### 5. Frontend checks

```cmd
npm run typecheck
.\node_modules\.bin\vitest.cmd run tests\outfit-pending-item.test.ts
npm test
npm run build
```

Expected: the new file **6/6**, then **21 test files / 104 tests** passing. Seeing 20 / 98 means
`tests\outfit-pending-item.test.ts` is stale or missing.

### 6. Start both servers

Two commands, two windows:

```cmd
start "ReWear API" cmd /k "cd /d D:\Projects\rewear\backend && npm run dev"
start "ReWear Web" cmd /k "cd /d D:\Projects\rewear && npm run dev"
```

Check the API in the first window's own prompt, or from a third window:

```cmd
curl http://localhost:5000/api/health
```

Then open **http://localhost:5173**. Stop a server with `Ctrl+C` (`Y` when asked).

### 7. Prove the feature works

1. Sign in — **`rahim@rewear.app`** / **`rewear123`**.
2. Go to **`/app/analyzer`**, upload a garment photo, confirm the analysis.
3. On the result page, find the **"Not sure about this one?"** card → click
   **"Preview outfits with this item"**.
4. You land on `/app/outfits?preview=1` with the banner *"Styling a garment that is not in your
   wardrobe yet"*, a **Not saved** badge, and **Review & save it** / **Remove** buttons. The garment is
   already selected; one recommendation is generated for you.
5. Every outfit shown must contain that garment, and its **Save** button must be disabled.
6. Click **Remove** → banner disappears, Save works again.
7. `dir`-equivalent in the UI: open **`/app/wardrobe`** — the previewed garment must **not** appear.

Optional API proof that the refusal is server-side, not just a greyed-out button — get a token, then:

```cmd
curl -X POST http://localhost:5000/api/ai/outfits -H "Authorization: Bearer YOUR_TOKEN" -H "Content-Type: application/json" -d "{\"itemIds\":[\"pending:abc\"],\"name\":\"Test\"}"
```

→ `400` with the "not in your wardrobe yet" message.

---

## If something goes wrong

```cmd
git checkout -- .
```

or, if you already committed:

```cmd
git reset --hard 71a7303
```

Nothing in Postgres needs undoing, so a rollback is purely a file restore.

Common snags in CMD specifically:

| Symptom | Cause / fix |
| --- | --- |
| `'tar' is not recognized` | Windows older than 10 1803 — use the `powershell -command "Expand-Archive …"` line |
| `'npm' is not recognized` | Node.js not on PATH — reinstall Node LTS (18+) with the "add to PATH" option, then reopen CMD |
| `P1012 ... url` from Prisma | You ran a global Prisma 7 — use `.\node_modules\.bin\prisma.cmd` |
| `EPERM`/locked files during `npm ci` | Close the dev servers and any editor holding `node_modules`, then retry |
| Tests pass 20 / 98 | The new test file didn't extract — rerun step 1 and re-check with `dir tests\outfit-pending-item.test.ts` |
| Port 5000 in use | `netstat -ano \| findstr :5000` then `taskkill /PID <pid> /F`, or change `PORT` in `backend\.env` |
