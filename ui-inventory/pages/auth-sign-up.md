# `/auth/sign-up`

**Files:** `app/auth/sign-up/page.tsx` → `sign-up-client.tsx` · **Access:** public
**Purpose:** create an account · **Primary action:** Create account
**Evidence:** **[observed]** — `screenshots/auth-sign-up__default.png`

Same `AuthShell` split layout as sign-in. Fields for name, email, password.
**Function:** `POST /api/v1/auth/email/register`, loading label "Creating account…", then
`/auth/verify-email`. States: default · loading · duplicate email · validation error.
Copy hardcoded English.
