# `/settings/*`

**Layout:** `app/settings/layout.tsx` → `RequireAuth` → `SettingsShell` → `ConsoleShell`
(sidebar + mobile drawer). **Access:** authenticated.
**Evidence:** **[code] only** — no settings screen was observed signed in.

## Shared chrome
Sidebar: workspace card (label "Workspace", `WorkspaceSwitcher`, role `StatusBadge`, plan
`StatusBadge`), then grouped nav:

| Group | Items |
|---|---|
| Personal | Profile · Security |
| Desktop | Devices |
| Workspace | Access · Billing · Plans · Invoices |
| Account | Account & data |

Below 1020px the desktop sidebar is hidden and a mobile bar + drawer take over
(`settings-mobile-bar`, `settings-mobile-drawer`, focus-trapped, Escape closes).

## Pages

| Route | Purpose | Key endpoints |
|---|---|---|
| `/settings/profile` | Name, avatar, preferences | `GET/PATCH /api/v1/account/profile` |
| `/settings/security` | Password + active sessions | `/api/v1/account/security`, `/sessions`, `/sessions/{id}`, `/revoke-all`, `/revoke-others`, `POST /auth/email/change-password` |
| `/settings/devices` | Paired Desktop devices | `GET /api/v1/account/devices`, `DELETE …/{id}` |
| `/settings/access` | Workspace members and roles | `GET /api/v1/workspaces/{id}/members` |
| `/settings/billing` | Subscription, usage, portal | `GET /api/v1/workspaces/{id}/billing`, `POST /api/v1/billing/portal` |
| `/settings/plans` | Plan catalogue and change | `GET /api/v1/plans`, `POST /billing/subscription/change-plan` |
| `/settings/invoices` | Invoice history | billing invoices (paginated `Page<T>`) |
| `/settings/account` | Account lifecycle, deletion | `/api/v1/account`, `POST /api/v1/account/deletion/cancel` |

## Known copy (from source)
Devices: "Type REVOKE to continue" · "Local presentation files will not be deleted".
Billing: usage metrics rendered through `formatMetric(item.metric)`.

## Destructive actions
Device revoke and session revoke use `ConfirmationDialog`; device revoke requires typing `REVOKE`.
**Observed in code, not executed** — all are state-changing and excluded by the read-only rule.

## Copy
Hardcoded English throughout.
