# YDeck web dashboard — UI inventory

Documentation only. No code was changed to produce this.

## Evidence base and its limits

**Read this first. It determines how far each section can be trusted.**

| Source | Coverage | Confidence |
|---|---|---|
| Repository (routes, components, API client, CSS) | Complete | **High** — authoritative |
| Running app, anonymous | All public routes + every auth redirect | **High** — observed |
| Running app, signed in as owner | **None** | — |

**No authenticated screenshots exist in this inventory.** No test credentials were provided and
none were created, because creating an account writes to the database and the task is read-only.
Every statement about a signed-in screen is therefore marked **[code]** — derived from reading the
source — rather than **[observed]**.

To finish the inventory, one of these is needed:

- credentials for an owner account on the local API (`localhost:2026`), or
- screenshots of the signed-in screens, or
- explicit permission to register a throwaway account.

The screens still needing capture are listed in `gaps.md` under "Not observed".

## Summary

| Metric | Count |
|---|---|
| Routes (`page.tsx`) | 33 |
| Layouts | 7 |
| Redirect-only routes | 4 |
| Auth-guarded layouts (`RequireAuth`) | 5 |
| Next.js API route handlers | 1 (`/api/waitlist`) |
| Exported React components | 77 |
| React context providers | 7 |
| Backend endpoints called by the client | 49 distinct path templates (51 call sites) |
| Entity types | 29 |
| Permission strings used in UI | 1 |
| Entitlement flags used in UI | 1 |

**Product areas:** (1) public marketing + legal, (2) authentication, (3) the console
(Home, Agents, Integrations, Sales Operator, Settings), (4) YDeck Desktop pairing and portal.

## Sitemap

- `/` — public landing
  - `/waitlist` — reporting-audit intake form
  - `/privacy`, `/terms`, `/security`, `/data-deletion` — legal
- `/auth` → redirects to `/auth/sign-in`
  - `/auth/sign-in`, `/auth/sign-up`, `/auth/verify-email`
  - `/auth/forgot-password`, `/auth/reset-password`, `/auth/resend-verification`
- `/workspace` — console Home (dashboard)
- `/agents` — agent catalogue
- `/integrations` — connected channels + Desktop devices
- `/desktop-portal` — YDeck Desktop product page (downloads, walkthrough)
- `/sales-operator` → redirects to `/sales-operator/channels`
  - `/sales-operator/channels` — channel management
  - `/sales-operator/channels/instagram/return` — OAuth return handler
- `/connect/instagram/error` — OAuth failure page
- `/desktop` → redirects to `/desktop/pairing`
  - `/desktop/pairing`, `/desktop/verify`
- `/settings` → redirects to `/settings/profile`
  - Personal: `/settings/profile`, `/settings/security`
  - Desktop: `/settings/devices`
  - Workspace: `/settings/access`, `/settings/billing`, `/settings/plans`, `/settings/invoices`
  - Account: `/settings/account`

## Navigation map

```mermaid
flowchart TD
  Landing["/ landing"] --> SignIn["/auth/sign-in"]
  Landing --> SignUp["/auth/sign-up"]
  Landing --> Waitlist["/waitlist"]
  Landing --> Legal["/privacy /terms /security /data-deletion"]

  SignUp --> Verify["/auth/verify-email"]
  Verify --> Workspace
  SignIn --> Workspace["/workspace (Home)"]
  SignIn -. "forgot" .-> Forgot["/auth/forgot-password"]
  Forgot --> Reset["/auth/reset-password"]
  Reset --> SignIn

  subgraph Shell["ConsoleShell — top bar on every console screen"]
    Workspace --> Agents["/agents"]
    Workspace --> Integrations["/integrations"]
    Agents --> SalesOp["/sales-operator/channels"]
    Agents --> Portal["/desktop-portal"]
    Integrations --> SalesOp
    Integrations --> Devices["/settings/devices"]
  end

  Workspace -. "account menu" .-> Profile["/settings/profile"]
  Workspace -. "account menu" .-> Billing["/settings/billing"]
  Workspace -. "account menu" .-> Account["/settings/account"]

  Profile --- Security["/settings/security"]
  Profile --- Devices
  Profile --- Access["/settings/access"]
  Profile --- Billing
  Billing --- Plans["/settings/plans"]
  Billing --- Invoices["/settings/invoices"]

  SalesOp -->|"Connect Instagram"| Meta["Meta hosted authorization"]
  Meta --> Return["/sales-operator/channels/instagram/return"]
  Meta -->|failure| IgError["/connect/instagram/error"]
  Return --> SalesOp

  DesktopApp["YDeck Desktop app"] --> Pairing["/desktop/pairing"]
  Pairing --> Devices

  Nav["Knowledge · Activity"]:::soon
  classDef soon fill:#eee,stroke:#bbb,color:#777;
```

`Knowledge` and `Activity` appear in the top navigation but are inert — see `gaps.md`.

## User flows

Steps marked **[code]** were read in source, not executed.

### Sign up
1. `/` → "Sign in" or primary CTA → `/auth/sign-up`
2. Submit name, email, password → `POST /api/v1/auth/email/register` **[code]**
3. → `/auth/verify-email` → `POST /api/v1/auth/email/verify-code` **[code]**
4. → `returnTo` or `/workspace`

### Sign in
1. `/auth/sign-in` — email + password, or "Continue with Google"
2. `POST /api/v1/auth/email/login` **[code]**
3. → `returnTo` query param, default `/workspace`

**Observed:** every `RequireAuth` route redirects anonymous visitors to
`/auth/sign-in?returnTo=<path>`. `/workspace` redirects **without** `returnTo` because it guards
itself in `ProductWorkspace` rather than via `RequireAuth`.

### First-time setup
1. `/workspace` — Home shows "Needs attention" items derived from live channel and device state
2. → "Connect a channel" → `/sales-operator/channels`, or "Pair Desktop" → `/settings/devices`

### Connect a channel
1. `/sales-operator/channels` → "Connect Instagram"
2. `POST …/sales-operator/channels/meta/begin` returns `authorizationUrl` **[code]**
3. Meta hosted Instagram Business Login
4. → `/sales-operator/channels/instagram/return` → asset list via
   `GET …/channels/meta/assets` → confirm via `POST …/channels/meta/confirm` **[code]**
5. Failure → `/connect/instagram/error`

Gated by permission `sales_operator.channel.manage` **and** flag
`agents.sales_operator.instagram_enabled`.

### Pair Desktop
1. Desktop app opens `/desktop/pairing` with a code
2. Approve → `POST /api/v1/desktop/pairing/approve` **[code]**
3. Device appears in `/settings/devices`

### Manage security
`/settings/security` — change password, view and revoke sessions
(`/api/v1/account/security`, `/api/v1/account/sessions`) **[code]**

### Manage billing
`/settings/billing` → plan change `/settings/plans`, history `/settings/invoices`,
Stripe portal via `POST /api/v1/billing/portal` **[code]**

## Files

- `pages/` — one file per route
- `components.md` — component catalog
- `tokens.md` — design tokens and inconsistencies
- `data-and-functions.md` — entities, endpoints, roles, limits, flags
- `gaps.md` — placeholders, dead ends, duplication, not-observed list
- `inventory.json` — the same data, structured
- `screenshots/` — 8 captured, all anonymous
