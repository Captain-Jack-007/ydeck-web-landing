# `/auth/sign-in`

| | |
|---|---|
| **Files** | `app/auth/sign-in/page.tsx` → `sign-in-client.tsx`; shell `AuthShell` |
| **Access** | Public. |
| **Purpose** | Authenticate an existing user. |
| **Primary action** | Sign in. |
| **Evidence** | **[observed]** — `screenshots/auth-sign-in__default.png` |

## Sections (observed)
Split card. **Left panel** (dark `#0d1117`, grid texture): logo + "YDeck", eyebrow "YDECK CLOUD", H2 "Your YDeck workspace, ready when you are.", body "Manage your workspace and connect authorized YDeck Desktop devices from one account."
**Right panel** (white): logo + "YDeck"; eyebrow "ACCOUNT ACCESS"; H1 "Sign in to YDeck"; "Continue to your YDeck workspace."; field "Email"; field "Password" with reveal toggle; primary button "Sign in"; divider "OR"; secondary "Continue with Google"; link "Forgot password?"; footer "New here? **Create an account**".

## Functions
| Label | Endpoint | Feedback |
|---|---|---|
| Sign in | `POST /api/v1/auth/email/login` | loading label "Signing in…"; then `router.push(returnTo)` |
| Continue with Google | `getGoogleStartUrl(returnTo, appOrigin)` | full redirect |
| Forgot password? | → `/auth/forgot-password` | — |
| Create an account | → `/auth/sign-up` | — |

`returnTo` is sanitised by `safeAuthReturnTo`; default `/workspace`.

## States
Default (observed) · loading ("Signing in…") · invalid credentials (`Alert`) · redirect-on-success.

## Copy
Hardcoded English. Not translated.
