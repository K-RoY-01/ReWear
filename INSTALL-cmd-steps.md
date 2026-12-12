# Install (cmd) — outfit preview garment

Project folder: `C:\Users\siman\Downloads\ReWear\rewear`

Zip must be here: `C:\Users\siman\Downloads\rewear-outfit-preview-garment.zip`

---

## Step 1 — go to the project folder

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

## Step 2 — unzip over the project

```text
tar -xf %USERPROFILE%\Downloads\rewear-outfit-preview-garment.zip
```

## Step 3 — check the files arrived

```text
dir tests\outfit-pending-item.test.ts
```

If that prints `File Not Found`, the zip is not in `Downloads` or has a different name — stop here.

## Step 4 — go to the backend

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear\backend
```

## Step 5 — install backend packages (only the first time / after a fresh clone)

```text
npm ci
```

## Step 6 — build the backend

```text
npm run build
```

## Step 7 — go back to the project root

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

## Step 8 — install frontend packages (only the first time / after a fresh clone)

```text
npm ci
```

## Step 9 — build the frontend

```text
npm run build
```

## Step 10 — run the tests

```text
npm test
```

Look for `Test Files 21 passed (21)` and `Tests 104 passed (104)`.

---

# Run it

## Step 11 — window 1: backend

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear\backend
```

```text
npm run dev
```

Leave this window open. It serves `http://localhost:5000`.

## Step 12 — window 2 (new cmd window): frontend

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```text
npm run dev
```

Open the address it prints — usually `http://localhost:5173`.

## Step 13 — check the feature

1. Sign in: `rahim@rewear.app` / `rewear123`
2. Go to `http://localhost:5173/app/analyzer`
3. Upload a clothing photo, confirm the analysis
4. On the result page click **Not sure about this one? → Preview outfits with this item**
5. You should land on `/app/outfits?preview=1` with a green banner saying the garment is not in your
   wardrobe yet, and a **Not saved** badge
6. Every outfit must include that garment, and its **Save** button must be greyed out
7. Open `/app/wardrobe` — the garment must NOT be there

---

# If something breaks

Undo everything:

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```text
git checkout -- .
```

| Problem | What to do |
| --- | --- |
| `'tar' is not recognized` | `powershell -command "Expand-Archive -Path '%USERPROFILE%\Downloads\rewear-outfit-preview-garment.zip' -DestinationPath '.' -Force"` |
| `'npm' is not recognized` | Install Node.js LTS, then close and reopen cmd |
| `P1012 ... url` in backend | Run `.\node_modules\.bin\prisma.cmd generate` inside `backend` |
| Port 5000 already in use | `netstat -ano | findstr :5000`, then `taskkill /PID <number> /F` |
| Tests show 20 / 98 | The new test file didn't extract — redo Step 2, then Step 3 |
