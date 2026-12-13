# `/auth/forgot-password`

**Files:** `app/auth/forgot-password/page.tsx` · **Access:** public
**Purpose:** request a reset code · **Primary action:** Send reset code
**Evidence:** **[observed]** — `screenshots/auth-forgot-password__default.png`

**Function:** `POST /api/v1/auth/email/password-reset/request`, loading label "Sending reset code…".
Continues to `/auth/reset-password` (`POST …/password-reset/confirm`, "Updating password…").
States: default · loading · unknown email · success.
