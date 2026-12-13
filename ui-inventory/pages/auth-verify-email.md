# `/auth/verify-email`

**Files:** `app/auth/verify-email/page.tsx` → `verify-email-client.tsx` · **Access:** public
**Purpose:** confirm the emailed code · **Primary action:** Confirm
**Evidence:** [code]

**Function:** `POST /api/v1/auth/email/verify-code`, loading label "Confirming code…", then
`router.push(query.returnTo)`. Resend path → `/auth/resend-verification`
(`POST /api/v1/auth/email/request-code`, "Sending code…").
States: default · loading · invalid/expired code · success redirect.
