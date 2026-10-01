# `/desktop/pairing` and `/desktop/verify`

**Files:** `app/desktop/pairing/page.tsx` → `pairing-client.tsx`; `app/desktop/verify/page.tsx`
**Layout:** `app/desktop/layout.tsx` · **Access:** public route, requires a session to approve
**Purpose:** authorize a YDeck Desktop installation against the web account
**Evidence:** anonymous state **[observed]** (`screenshots/desktop-pairing__anonymous.png`);
authenticated flow **[code]**

## Copy (from source)
"Sign in to connect YDeck Desktop" · "Switch account" · "Browser session could not be restored" ·
"Retry session" · "Allow this Desktop app to connect to your YDeck account?" · "Allow" · "Deny" ·
"You can return to YDeck Desktop." · "Pairing was denied. You can close this tab."

## Functions
| Label | Endpoint | Confirm |
|---|---|---|
| Allow | `POST /api/v1/desktop/pairing/approve` | explicit two-button choice |
| Deny | `POST /api/v1/desktop/pairing/deny` | explicit |

**Security boundary (asserted by `tests/workspace-shell.test.ts`):** the client never handles
`pairingSecret`, `refreshToken`, `accessToken`, `postMessage`, `localStorage` or a
`pairing/status` poll. After a decision it does `router.replace("/desktop/pairing")`.

States: unauthenticated · session-restore failure · decision pending · approved · denied.
