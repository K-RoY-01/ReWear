# Sign in with Google — setup and upgrade

This is the complete, honest guide to the feature. Two parts: what to do on your
machine, and what to do in the Google Cloud console.

---

## Part 1 — Apply the code (5 minutes)

The bundle is `rewear-google-signin-patch.zip`. Its folders mirror the project, so
extracting it **over** your project root replaces exactly the changed files and
adds the new ones.

### 1. Back up first

```cmd
cd /d C:\Users\siman\Downloads\ReWear
```

In File Explorer, copy the `rewear` folder to `rewear-backup` before going further.
That is your undo button.

### 2. Extract the patch over the project root

Right-click `rewear-google-signin-patch.zip` → **Extract All** → set the
destination to:

```
C:\Users\siman\Downloads\ReWear\rewear
```

Choose **Replace files in the destination** when Windows asks. Do not extract into
the folder *containing* `rewear` — the archive already contains `backend\` and
`src\` at the right depth.

### 3. Update the database

```cmd
cd /d C:\Users\siman\Downloads\ReWear\rewear\backend
npx prisma migrate deploy
npx prisma generate
```

The first command adds the `googleId` column and makes `passwordHash` nullable.
**Your existing users and wardrobe data are untouched.**

### 4. Rebuild both halves

```cmd
npm run build
cd ..
npm run build
```

If `npm run build` fails with "tsc is not recognized" in the backend, you are on a
production-only install: run `npm install` there once, or start the API with
`npm run dev` instead (it runs the TypeScript directly).

### 5. Restart

```cmd
cd backend
npm start
```

Then hard-refresh the browser with `Ctrl+Shift+R`. Open **Profile & Settings** and
check the two toggles — they should now sit inside their tracks at both ends.
That confirms the rebuilt frontend is the one being served.

Until you do Part 2, the login screen looks exactly as it does today: no Google
button, password sign-in working normally. The feature stays invisible until
credentials exist, by design.

---

## Part 2 — Create the Google credentials (5 minutes, free)

The code cannot create these for you: an OAuth client is issued by Google to an
account holder.

1. Go to <https://console.cloud.google.com> and sign in with any Google account.
2. Top bar → project selector → **New project** → name it `ReWear` → **Create**,
   then make sure it is selected.
3. Left menu → **APIs & Services** → **OAuth consent screen**
   - User type: **External** → **Create**
   - App name: `ReWear`, User support email: your address, Developer contact: your
     address
   - **Save and continue** through Scopes and Test users without adding anything.
   - Email/profile scopes are non-sensitive, so no Google review is needed to use
     this in production later.
4. Left menu → **Credentials** → **Create credentials** → **OAuth client ID**
   - Application type: **Web application**
   - Name: `ReWear local`
   - **Authorised redirect URIs** → **Add URI**, paste exactly:

     ```
     http://localhost:5000/api/auth/google/callback
     ```

     One character wrong and Google returns `redirect_uri_mismatch`. No trailing
     slash.
   - **Create**
5. Copy the **Client ID** and **Client secret**. The secret is shown once.

### 6. Put them in `backend\.env`

```
GOOGLE_CLIENT_ID=123456789-abcdefg.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxxxxxxxxxx
```

Restart the API. Then:

```cmd
curl http://localhost:5000/api/auth/providers
```

`{"password":true,"google":true}` means the button will appear. `google:false`
means the file did not save, or the server was not restarted — `.env` is read once
at boot.

---

## What happens when someone clicks it

1. Browser navigates to `/api/auth/google/start`, which 302s to Google with a
   `state` value and a PKCE challenge. Both are logged in an httpOnly cookie.
2. The user picks an account and consents.
3. Google redirects back to `/api/auth/google/callback` with a one-time code.
4. The server verifies the state, exchanges the code for an access token, reads the
   verified profile, finds or creates the user, issues the **same** session cookie
   the password flow issues, and redirects to `/app` (or `/onboarding` for a new
   account).

New accounts land on onboarding because their preferences are empty. That is
expected, not a bug.

---

## If something goes wrong

| What you see | Cause |
| --- | --- |
| No Google button | `providers` says `google:false` — bad or missing env values, or no restart |
| `redirect_uri_mismatch` at Google | The URI in the console differs from `http://localhost:5000/api/auth/google/callback` |
| `Error 403: access_denied` | The consent screen is still in **Testing** and your address is not a test user. Add it under *OAuth consent screen → Test users* |
| Back at `/login` with **no** error message | Fixed in the 8 Dec update: the SPA gated on a local session record that a redirect can never write. Re-apply the patch and rebuild the frontend |
| Bounced to `/login?error=google_expired` | You took longer than 10 minutes at the consent screen. Try again |
| Bounced to `/login?error=google_failed` | Look at the API console — the real reason is logged as `google oauth callback failed` |
| "That account signs in with Google" | Correct: that account has no password. Use the Google button, or reset the password to set one |

---

## Security notes worth knowing

- **State + PKCE** stop both login-CSRF and code interception. The verifier never
  leaves the server, so a stolen code is useless.
- `email_verified` is checked explicitly, not assumed.
- `prompt=select_account` always shows the chooser, so a shared laptop does not
  silently sign the next person in as the last one.
- An existing password account with the same email is **linked**, not duplicated —
  Google has already proven control of the address.
- An account already bound to a different Google id is **refused**, never
  re-pointed.
- Landing in production later: add the deployed callback URI
  (`https://your-host/api/auth/google/callback`) to the same OAuth client, and set
  `GOOGLE_REDIRECT_URI` if a proxy rewrites the host.
