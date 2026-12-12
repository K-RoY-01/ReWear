# Editing `.env` files from cmd (Windows)

Two env files matter in ReWear:

| File | Read by | When it is applied |
| --- | --- | --- |
| `backend\.env` | the API (dotenv) | **on server start** — restart the backend after editing |
| `.env` / `.env.local` | Vite, at **build** time (`VITE_*` values) | **after `npm run build`** — a restart alone does nothing |

Never committed (`.gitignore` covers `.env` and `.env.*` except `.env.example`), so they never travel
between machines — that is by design.

---

## 1. Create them from the examples (first time only)

```text
cd /d C:\Users\siman\Downloads\ReWear\rewear
```

```text
copy .env.example .env
```

```text
copy backend\.env.example backend\.env
```

If the file already exists, cmd asks `Overwrite ...? (Yes/No/All)` — answer `N` unless you mean it.

---

## 2. Look at a value before changing it

```text
type backend\.env
```

```text
findstr /n "^DATABASE_URL" backend\.env
```

`/n` shows the line number, which is handy when you are about to edit it.

---

## 3. Edit it — the reliable way (Notepad)

```text
notepad backend\.env
```

Change the line, `Ctrl+S`, close. Same for the frontend file:

```text
notepad .env.local
```

> Notepad saves as plain UTF-8 and keeps CRLF, which is exactly what dotenv and Vite want. This is why
> it is the recommended path — no quoting rules, no stray spaces.

---

## 4. Edit one value without opening an editor

PowerShell is already on Windows; this replaces the whole line for a key:

```text
powershell -command "$p='backend\.env'; $t=[IO.File]::ReadAllText($p) -replace '(?m)^DATABASE_URL=.*$','DATABASE_URL=postgresql://postgres:YOURPASSWORD@localhost:5432/rewear?schema=public'; [IO.File]::WriteAllText($p,$t)"
```

The value inside the second single-quoted string is taken literally — no escaping, and `?`, `/`, `:`,
`@`, `!` are all safe there. If the key does not exist yet, the replace does nothing; use §5 to add it.

### Generate a real `AUTH_SECRET`

```text
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copy the output, then paste it into `AUTH_SECRET=` (Notepad, or the one-liner above with
`AUTH_SECRET` in both places).

---

## 5. Add a key that is not there yet

`>>` appends. **No space before `>>`**, and check the file ends with a newline first (`type` and look
at the last line), otherwise the new key is glued onto the previous one:

```text
echo VITE_AI_TIMEOUT_MS=180000>> .env
```

Safer version that always starts on a fresh line:

```text
powershell -command "$p='.env'; [IO.File]::AppendAllText($p, \"`nVITE_AI_TIMEOUT_MS=180000\");"
```

(`\`n` is the PowerShell escape for a newline; in a double-quoted cmd argument use the backtick as shown.)

---

## 6. Disable a key without deleting it

Put a `#` in front — comments are ignored by both dotenv and Vite:

```text
powershell -command "$p='backend\.env'; $t=[IO.File]::ReadAllText($p) -replace '(?m)^OPENAI_API_KEY=','# OPENAI_API_KEY='; [IO.File]::WriteAllText($p,$t)"
```

---

## 7. Apply the change

**`backend\.env`** — restart the API. In the backend window: `Ctrl+C`, then

```text
npm run dev
```

(or `npm start` if she runs the built version).

**`VITE_*` in `.env` / `.env.local`** — Vite bakes those values into the bundle, so a reload is not
enough:

```text
npm run build
```

```text
cd backend
```

```text
npm run dev
```

Then `Ctrl+Shift+R` in the browser.

---

## 8. Recipes for the settings you actually touch

| Goal | File | Line |
| --- | --- | --- |
| Point at the local database | `backend\.env` | `DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/rewear?schema=public` |
| Turn the API on for the UI | `.env.local` | `VITE_API_BASE_URL=/api` |
| Run the UI in standalone demo mode | `.env.local` | `VITE_API_BASE_URL=` (leave empty) |
| Use Gemini instead of OpenAI | `backend\.env` | `OPENAI_API_KEY=<gemini key>`, `OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/`, `OPENAI_MODEL=gemini-3.5-flash-lite` |
| Use a local Ollama model | `backend\.env` | `OPENAI_BASE_URL=http://localhost:11434/v1`, `OPENAI_MODEL=llava`, `OPENAI_API_KEY=ollama` |
| Keep the labelled sample engine instead of failing | `backend\.env` | `AI_FALLBACK_ON_ERROR=true` |
| Change the API port | `backend\.env` | `PORT=5000` |

---

## 9. Things that bite

| Symptom | Cause |
| --- | --- |
| Value has a trailing space | `set VAR=value ` style typos — use `findstr` to check, or edit in Notepad |
| `VITE_*` change seems ignored | It is inlined at build time: run `npm run build`, then reload |
| `PORT` change ignored | The old server is still running — close that window first (`netstat -ano \| findstr :5000`) |
| Two keys on one line | `echo ... >>` appended without a newline — see §5 |
| `DATABASE_URL` edited but Prisma still uses the old one | Prisma reads `backend\.env` from the **backend** folder; make sure you edited that file, not the root one |
| `P1001 Can't reach database server` | The password or the database name in the URL is wrong, or Postgres is not running |
| `setx` / `set` did not change the file | Those change a shell/session variable only. `set DATABASE_URL=...` lasts for that cmd window; `setx` writes to the user profile. Neither touches `.env` |
| Quotes around a value | dotenv keeps them literally in some cases — do not quote values in `.env` |

---

## 10. Back it up before a risky edit

```text
copy backend\.env backend\.env.bak
```

Restore with:

```text
copy backend\.env.bak backend\.env
```

`.env.bak` is ignored by git (`*.bak` is not explicitly listed, but `.env.*` is), so keep backups
outside the repo if you want to be sure they never get committed.
