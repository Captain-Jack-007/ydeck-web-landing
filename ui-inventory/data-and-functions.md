# Data model, API surface, roles and limits

All endpoint behaviour is **[code]** — read from the client in `src/api/`, not executed.
The browser calls same-origin `/api/v1/*`; `next.config.mjs` proxies that to
`http://localhost:2026` in development and `https://api.ydeck.app` in production.

## Entities

29 exported types in `src/api/types.ts` plus the Sales Operator types.

| Entity | Key fields | Notes |
|---|---|---|
| `CurrentUser` | id, displayName, primaryEmail, avatarUrl, `authenticationMethods[]`, createdAt | Auth methods: `google_oauth` · `email_password` · `email_code` |
| `SafeUserProfile` | profile fields | `/settings/profile` |
| `AccountSecuritySummary` | password state, session info | `/settings/security` |
| `AccountSession` | id, device, ip, lastSeen | Revocable |
| `Workspace` | id, name, type, status, role, isCurrent | `type` distinguishes personal vs organization |
| `WorkspaceMembership` | role, status | |
| `WorkspaceMember` | member record | `/settings/access` |
| `WorkspacePermission` | `string` | Only `sales_operator.channel.manage` is checked in UI |
| `PublicPlan` / `PlanOffer` | plan catalogue | `/settings/plans` |
| `SubscriptionSummary` | planKey, planName, status | `SubscriptionStatus` is a union |
| `EntitlementSummary` | `booleans`, `limits`, `values` | Drives feature gating |
| `UsageSummary` | metric, used, limit, remaining, periodStart/End | Real usage meters |
| `WorkspaceBillingSummary` | subscription, payment, entitlements, usage, availableActions | |
| `PublicInvoice` | number, status, amounts, currency, hosted/pdf URLs | `/settings/invoices` |
| `AccountDesktopDevice` | id, name, status, trustLevel, lastSeenAt, approvedAt, firstSeenAt | `status`: active · blocked · revoked · disabled |
| `PairingApprovalResponse` / `PairingDenialResponse` | pairing outcome | |
| `SalesChannelConnection` | id, provider, status, accountName, username, imageUrl, linkedBusinessName, capabilities[], inboundIngestionEnabled, automatedRepliesEnabled, connectedAt, disconnectedAt, authorizationExpiresAt, lastInboundEventAt, lastOutboundDeliveryAt, lastHealthCheckAt, lastHealthyAt, lastErrorAt, safeErrorCode, safeErrorMessage, revision | `provider`: instagram · facebook · telegram · string |
| `InstagramAsset` | externalAccountId, name, username, imageUrl, linkedBusinessName, capabilities[], tokenExpiresAt | Account picker |
| `Page<T>` | items, page, limit, total, hasNextPage | Pagination envelope |

**Entities that do not exist:** Conversation, Lead, Activity, Agent (as a server entity),
Knowledge source. The agent catalogue is a client-side constant in `src/lib/agents.ts`.

## API surface — 38 endpoints

### Auth (`src/api/auth/index.ts`)
| Method | Path | Used by |
|---|---|---|
| POST | `/api/v1/auth/email/register` | `/auth/sign-up` |
| POST | `/api/v1/auth/email/login` | `/auth/sign-in` |
| POST | `/api/v1/auth/email/request-code` | `/auth/resend-verification` |
| POST | `/api/v1/auth/email/verify-code` | `/auth/verify-email` |
| POST | `/api/v1/auth/email/password-reset/request` | `/auth/forgot-password` |
| POST | `/api/v1/auth/email/password-reset/confirm` | `/auth/reset-password` |
| POST | `/api/v1/auth/email/change-password` | `/settings/security` |
| POST | `/api/v1/auth/logout` · `/logout-all` | Account menu, security |
| GET | `/api/v1/me` | `AuthProvider` bootstrap |
| POST | `/api/v1/auth/refresh` | `src/api/client.ts` — session restore |

Google OAuth start URL is built by `getGoogleStartUrl()`.

### Account (`src/api/account/index.ts`)
`GET/PATCH /api/v1/account/profile` · `GET /api/v1/account/security` ·
`POST /api/v1/account/password/set` · `GET /api/v1/account/sessions` ·
`DELETE /api/v1/account/sessions/{id}` · `POST …/revoke-all` · `POST …/revoke-others` ·
`/api/v1/account` · `POST /api/v1/account/deletion/cancel`

### Workspace (`src/api/workspace/index.ts`)
`GET /api/v1/workspaces` · `GET /api/v1/workspaces/current` ·
`POST /api/v1/workspaces/{id}/select` · `POST /api/v1/workspaces` ·
`PATCH /api/v1/workspaces/{id}` · `GET /api/v1/workspaces/{id}/members`

### Billing (`src/api/billing/index.ts`)
`GET /api/v1/plans` · `GET /api/v1/workspaces/{id}/billing` ·
`POST /api/v1/billing/portal` · `POST /api/v1/billing/subscription/change-plan` ·
`POST …/cancel` · `POST …/reactivate`

### Devices (`src/api/devices/index.ts`)
`GET /api/v1/account/devices` · `DELETE /api/v1/account/devices/{id}` ·
`POST /api/v1/desktop/pairing/approve` · `POST /api/v1/desktop/pairing/deny`

### Sales Operator (`src/api/sales-operator/index.ts`)
Base: `/api/v1/workspaces/{workspaceId}/sales-operator`

| Method | Path | Purpose |
|---|---|---|
| GET | `/channels` | List connections |
| POST | `/channels/meta/begin` | Start Meta authorization; body `{provider, redirectTarget}` |
| GET | `/channels/meta/assets?provider&authorizationSessionId` | Eligible accounts |
| POST | `/channels/meta/confirm` | Confirm selected accounts |
| POST | `/channels/{id}/test` | Test connection |
| POST | `/channels/{id}/refresh` | Refresh authorization |
| POST | `/channels/{id}/pause` · `/resume` | Pause / resume |
| PATCH | `/channels/{id}/settings` | `{automatedRepliesEnabled}` |
| DELETE | `/channels/{id}` | Disconnect |
| GET | `/overview` · `/runtime` · `/configuration` | Reloaded together after mutations |

### Next.js handler
`POST /api/waitlist` — the only route handler in this app. Writes to Supabase.

## Roles and permissions

- Roles appear as free strings: `owner`, `admin`, `member`, `viewer`. Each appears exactly once in
  the client; there is no role enum.
- Membership role is surfaced in the Settings sidebar as a `StatusBadge`.
- **Only one permission is checked anywhere in the UI:** `sales_operator.channel.manage`, gating
  channel connect/manage actions. Everything else relies on the backend rejecting the call.

## Feature flags and limits

| Kind | Key | Effect |
|---|---|---|
| Entitlement flag | `agents.sales_operator.instagram_enabled` | When explicitly `false`, Instagram connect is disabled with "Instagram unavailable". Absent is treated as enabled. |
| Usage metrics | from `billing.usage[]` | Observed keys in the plan catalogue: `monthly_slides`, `max_slides_per_deck`, `team_members` |
| Plan feature flags | plan catalogue | `sales_operator`, `pptx_export`, `html_export`, `local_generation`, `premium_themes`, `visual_qa`, `visual_repair`, `asset_inspections`, and ~20 `report_intelligence_*` keys including `_1c` and `_sap` |

**Note:** the `report_intelligence_*`, `_1c` and `_sap` flags exist in the plan catalogue but have
no UI anywhere. The agent catalogue deliberately marks those agents "Coming soon" regardless of
entitlement.

## "Coming soon" surfaces

| Where | Items |
|---|---|
| Top navigation | Knowledge, Activity — inert `<span aria-disabled="true">` with a "Soon" chip |
| `/agents` "Planned" | Report Agent, Company Intelligence, Finance Agent, Operations Agent — no `href` |
| Sales Operator sidebar | Inbox, Customers, Analytics — inert `<li aria-disabled="true">` |
| `/workspace` | "Recent activity" — permanent empty state; no activity endpoint exists |
