# `/connect/instagram/error`

**Files:** `app/connect/instagram/error/page.tsx` + `instagram-error.css` · **Access:** public
**Purpose:** explain a failed Instagram OAuth attempt · **Primary action:** return to channels
**Evidence:** **[observed]** — `screenshots/connect-instagram-error__default.png`

Rendered when Meta returns an error or the user cancels. Has its **own stylesheet**, separate from
both the console and landing systems. Component `InstagramOAuthError` exists in
`components/sales-operator/` for the in-app equivalent — two surfaces for the same failure.
