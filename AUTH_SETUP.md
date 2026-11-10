# Console sign-in — setup

The live console (`/console`) now needs a signed-in, **approved** account.
Visitors sign in with **Google**, **Microsoft** or **email + password**
(Firebase Authentication). The backend checks every sign-in before it hands
out a call ticket, so skipping the website's login screen doesn't get anyone
a call.

| Visitor | What they see |
|---|---|
| Not signed in | Redirected to `/login` |
| Signed in, email not verified | "Verify your email" (resend / continue) |
| Verified, not on the approved list | "Waiting for approval" |
| Verified and approved | The live console, with "Signed in as … · Sign out" |
| Calls `/token` directly without signing in | `401` from the backend, no ticket |

---

## 1. Create the Firebase project (≈5 min)

1. Go to <https://console.firebase.google.com> → **Add project** (e.g. `kerivo`). Google Analytics is optional.
2. **Project settings (gear) → General → Your apps → Web (`</>`)** → register an app (no hosting needed).
3. Copy these four values from the config it shows into the website's `.env`:

   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_APP_ID=...
   ```

   These are public identifiers, safe in the website and in git.

## 2. Turn on the sign-in methods

**Authentication → Get started → Sign-in method:**

- **Email/Password** → Enable → Save.
- **Google** → Enable → choose a support email → Save.
- **Microsoft** → Enable. It asks for an *Application ID* and *Application secret* — get them like this:
  1. Open <https://entra.microsoft.com> → **App registrations → New registration**.
  2. Name: `Kerivo sign-in`. Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**.
  3. Redirect URI → platform **Web** → paste the redirect URL shown in Firebase's Microsoft dialog
     (looks like `https://your-project.firebaseapp.com/__/auth/handler`). Register.
  4. Copy **Application (client) ID** → Firebase "Application ID".
  5. **Certificates & secrets → New client secret** → copy the **Value** (not the ID) → Firebase "Application secret". Save.
     Note the secret's expiry date — renew it before it expires or Microsoft sign-in stops working.

**Authentication → Settings → Authorized domains** — make sure these are listed:
`localhost`, `abhay02-git.github.io`, `aivoice.gitsoftwaretech.in` (plus any other address the site runs on).

Optional: **Authentication → Templates** lets you set the sender name of the verification / password-reset emails to "Kerivo".

## 3. Website

```bash
npm install          # adds the firebase package (also updates package-lock.json — commit it,
                     # GitHub Actions uses `npm ci` and fails if the lock file is out of date)
npm run dev
```

## 4. Backend (`sarvam-api-based-voice-ai`)

Changed files: `backend/app/auth.py` (new), `backend/app/main.py`, `backend/app/config.py`,
`backend/requirements.txt` (adds `PyJWT[crypto]`), `.env.example`.

Add to the backend `.env`:

```env
FIREBASE_PROJECT_ID=your-project          # same as VITE_FIREBASE_PROJECT_ID
AUTH_ALLOWED_DOMAINS=gitsoftwaretech.com  # anyone with a verified @gitsoftwaretech.com email
AUTH_ALLOWED_EMAILS=                       # extra individual emails, comma-separated
AUTH_DISABLED=false
# The browser addresses the website runs on (production aivoice.gitsoftwaretech.in is built in):
CORS_EXTRA_ORIGINS=http://localhost:5173,https://abhay02-git.github.io
```

Then reinstall and restart:

```bash
pip install -r backend/requirements.txt
docker compose up -d --build token-api     # on the server
```

To approve someone, add their email to `AUTH_ALLOWED_EMAILS` and restart `token-api`.
No Firebase service-account key is needed — the backend only checks tokens against Google's public keys.

`AUTH_DISABLED=true` skips the check for quick local testing. **Never** set it on a server.

## 5. Check it works

1. Signed out → open `/console` → you land on `/login`.
2. Sign in with an approved Google account → console opens.
3. Sign in with an approved Microsoft account → console opens.
4. Sign up with email + password → "Verify your email" → click the link → **I've verified — continue** → console (if approved).
5. Sign in with an email that isn't approved → "Waiting for approval", and no call can start.
6. From a terminal: `curl -i https://aivoice.gitsoftwaretech.in/token` → `401 Please sign in to use the live console.`

## New endpoints

- `GET /auth/me` — needs `Authorization: Bearer <Firebase ID token>`; returns `{email, name, email_verified, approved}`. Used by the website to pick the right screen.
- `GET /token` — unchanged response, but now returns `401` (not signed in / expired), `403` (email not verified / not approved) or `503` (sign-in not configured on the server) instead of a ticket.
