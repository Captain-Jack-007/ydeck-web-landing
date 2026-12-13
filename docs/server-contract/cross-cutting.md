# YDeck API cross-cutting audit

Static read of `src/` (branch `smart`). **[inferred]** marks conclusions not confirmed with runtime data.

## 1. Permissions model

- Roles: `owner | admin | member | viewer` (`src/models/enums.ts:13`). There are no custom roles. The legacy `editor` value is normalised to `member`, and unknown values become `viewer` (`workspaces/workspace.permissions.ts:119-127`).
- Catalogue: 49 static permissions (`workspaces/workspace.contracts.ts:3-53`). Mapping is in `workspace.permissions.ts:8-117`, and `can()` requires an active membership (:129-139).
- `requireWorkspacePermission(p)` reads `req.params.workspaceId`, calls `assertWorkspacePermission` (membership lookup), and attaches `req.workspace.permissions` (`middleware/workspace.ts:24-43`). `resolveSelectedWorkspace` does the same for the session's selected workspace (:45-61).
- The owner set is identical to the admin set. Owner protection exists only in `ownerMutationDecision` (an admin cannot change or remove an owner, and the last owner is protected; :153-164). Owners cannot be added through the API, since the add/patch role enum is `admin|member|viewer` (`workspace.routes.ts:46-53`).

| Permission | owner | admin | member | viewer |
|---|---|---|---|---|
| workspace.read, member.read, deck.read, job.read, asset.read, device.read, pack.read, branding.read, preference.read, billing.read | Y | Y | Y | Y |
| sales_operator.analytics.read, report_intelligence.run.read, report_intelligence.document.read, report_intelligence.document.artifact.read | Y | Y | Y | Y |
| deck.create, deck.update, job.create, job.update, asset.create, device.create, pack.manage | Y | Y | Y | - |
| sales_operator.conversation.read, sales_operator.conversation.reply, sales_operator.lead.read, sales_operator.lead.manage | Y | Y | Y | - |
| report_intelligence.run.create, .run.cancel, .document.edit, .document.export, .document.presentation | Y | Y | Y | - |
| workspace.update, member.add, member.remove, member.role.update, deck.delete, asset.delete, device.manage | Y | Y | - | - |
| branding.update, preference.update, billing.manage | Y | Y | - | - |
| sales_operator.install, .manage, .channel.manage, .configuration.manage, .analytics.export | Y | Y | - | - |
| report_intelligence.run.review, .document.review, .document.publish, .template.manage | Y | Y | - | - |

Gaps:
- **Endpoints guarded only by `workspace.read` (open to viewers)**, in `salesOperator/salesOperator.routes.ts`:
  - catalog/status/overview/runtime: :356, :369-376
  - `POST /invoke`: :387
  - operator conversations: :392-394
  - channels list: :415
  - Instagram social summary/content/customer-voice/audience-language/knowledge-candidates/analyze: :431-461
  - configuration GET: :463
  - company-knowledge summary/core/health/test/facts/conflicts: :469-496
  - knowledge list/search/get: :519-532
  - Both sockets also use only `workspace.read` (`realtime/salesOperator.socket.ts:155`, `companyKnowledgeTest.socket.ts:103-108`).
  - Operator tools re-check fine-grained permissions (`agents/tools/salesOperator.tools.ts:126-129`), so `/invoke` does not leak conversations directly. However, `customer-voice` returns customer comment text to viewers.
- **Members have full conversation read/reply and lead management.** There is no per-channel or per-assignee scoping. Every member sees every channel's conversations.
- **Admins can manage billing.** `billing.manage` is not owner-only.
- **The member seat limit is unenforced** (`team_members`; see security finding L-7).

## 2. Plans and entitlements for Sales Agent / Operator

Seeds are in `src/modules/commercial/defaultPlans.ts:67-254`. Limit keys are listed in `commercial.contracts.ts:37-56`.

| Plan (type) | sales_operator | monthly_slides | max_slides_per_deck | team_members |
|---|---|---|---|---|
| free (free) | false | 50 | 10 | 1 |
| teacher (paid) | false | 105 | 15 | 1 |
| pro (paid) | false | 500 | 50 | 1 |
| team (paid) | false | 2000 | 75 | 10 |
| enterprise (enterprise) | **false** | unset | 100 | unset |
| internal_beta (internal) | **true** | unset | 100 | unset |

- **Only `internal_beta` enables Sales Operator.** Free, paid and enterprise plans all ship `sales_operator: false`. Customers get access through a per-workspace grant (`WorkspaceEntitlementGrant` model) or a release commercial-access policy (`salesOperator/access.ts:62-68,107-149`).
- **There are no Sales entitlements for channel count, members, or message volume.** No such keys exist in `LIMIT_ENTITLEMENT_KEYS`, and usage metrics cover only slides and reports (`usage/usage.service.ts:16-24`). The only bounds are operational:
  - webhook body size `SALES_OPERATOR_WEBHOOK_MAXIMUM_BYTES` (`config/salesOperator.ts:73`)
  - route limiters (`salesOperator.routes.ts:168-169`)
  - socket limits (120 invokes per minute, 3 concurrent)
- **Starting the agent requires three things** (`access.ts:101-105`): the entitlement, plus the flags `automatic_replies_enabled` and `human_handoff_enabled`.

## 3. Feature-flag scope (incl. `agents.sales_operator.instagram_enabled`)

- Flags are global definitions (`models/DesktopFeatureFlag.ts:19-32`) plus rules. Each rule has a `targetType` of `global | environment | release_channel | platform | architecture | desktop_version | plan | workspace | user | percentage` (:6-17).
- **Precedence** (`desktopControl.service.ts:187-198`): user 700 > workspace 600 > plan 500 > desktop_version > release_channel > platform > architecture > percentage > environment > global. The first matching rule wins (`evaluateFeatureMap`, :597-649).
- **`agents.sales_operator.instagram_enabled`:** the seeded default is `true` in all environments (`desktopControl.service.ts:176`). It is **global by default**, and can be set **per workspace** (or per user/plan) by adding a `FeatureFlagRule` with `targetType:'workspace'` and `targetValue:<workspaceId>`. Enforcement is in `access.ts:94-99` (`agents.sales_operator.${provider}_enabled`).
- **Other sales flags** (telegram, facebook, automatic_replies, handoff, follow_up, analytics, report/presentation generation, catalog_visible, installation_enabled) default to `env.nodeEnv !== 'production'` (:173-184). They are off in production unless a rule enables them.
- **Web callers are evaluated with synthetic desktop context** (`access.ts:39-52`). The percentage bucket uses `sessionId` (security finding M-6).
- **Flags and entitlements the web never uses** (per caller; not verifiable here, since there is no web repo):
  - entitlements: `report_intelligence_*` incl. `report_intelligence_sap` and `report_intelligence_1c` (`defaultPlans.ts:21-52`)
  - flags: `enterprise.1c.enabled`, `agents.sap_intelligence.sandbox_demo_enabled`, `cloud.skill_pack_registry.sap_sandbox_demo_enabled` (:166-170)
  - These serve desktop and report-intelligence modules only.

## 4. Realtime

- **WebSockets:** Socket.IO is attached to the HTTP server at path `/realtime` (`realtime/socket.ts:23-35`, `server.ts:20`).
  - Auth: an access token from `handshake.auth.token` or `Authorization: Bearer`, validated once by `authenticateAccessToken` (:37-46, :115-126).
  - Events:
    - `deck:subscribe` / `deck:unsubscribe`: per-job rooms that need `job.read`; replay comes from the Mongo job event log (:51-97, :128-139).
    - `sales-operator:invoke` / `:cancel` and its `sales-operator:event` stream (started/status/delta/completed/canceled/error): `salesOperator.socket.ts:89-112`.
    - `company-knowledge-test:invoke` / `:cancel` (`companyKnowledgeTest.socket.ts:60-73`).
  - **No server push for inbound customer messages, new leads, handoffs or channel status.** The web must poll for these.
- **SSE:**
  - `GET /v1/jobs/:jobId/events` (`decks/decks.routes.ts:379-433`)
  - `GET /api/decks/:deckId/events` (`compat/apiCompat.routes.ts:617-650`)
- **Pub/sub:** none. The bus is an in-process `EventEmitter` (`decks/jobs.events.ts:18`). There is no Redis, no Socket.IO adapter, and no Mongo change streams.
- **Not multi-instance safe for live delivery.** Events emitted on instance A never reach sockets or SSE on instance B. Deck replay via `afterSeq` partly compensates.
- **No re-authentication after handshake** (security finding M-5).

## 5. Notifications

- **Email only.** The provider is selected by `AUTH_MAIL_PROVIDER` = `disabled | console | resend`. Resend needs `RESEND_API_KEY` and `AUTH_EMAIL_FROM`. `console` is allowed only with the dev static code, which is prohibited in production (`config/auth.ts:156-170,241-248,271-281`).
- **Code emails:** `register`, `login`, `verify_email`, `reset_password`, `change_email` (`models/enums.ts:75-81`, `auth/authEmailTemplates.ts:95-117`).
- **Security notifications:** `email_change_requested`, `email_changed`, `email_change_cancelled`, `password_changed`, `password_reset_completed`, `sessions_revoked`, `account_deletion_requested`, `account_deletion_cancelled`, `account_deleted`, `account_export_ready` (`auth/authMailSender.ts:26-36`).
- **No new-login or new-device alert email.**
- **No push** (FCM/APNs/web-push) and no in-app notification model.
- **No Sales Operator notifications** (handoff, new lead, channel disconnected).
- **No user notification preferences.** No `notif*` field exists in any model under `src/models`.

## 6. Localisation

- **Server error messages are English only.** `ApiError` carries a stable `code` plus an English `message` (e.g. `middleware/error.ts:19-27`). There is no message catalogue and no `Accept-Language` handling anywhere in `src/`. Clients should localise by `code`.
- **Auth emails are English only.** Templates accept `locale` but always render `locale: 'en'` (`authEmailTemplates.ts:8,17,52,175`).
- **Profile languages:** `en`, `ru`, `uz-Latn`, `uz-Cyrl`, `zh` (`models/enums.ts:84`).
- **Sales Operator (operator chat) supports uz/ru/en/zh.**
  - Language is detected per message (`salesOperator/intelligence.ts:326-355`; Uzbek Cyrillic and Latin, Russian, Chinese and English markers, plus colloquial Uzbek normalisation).
  - The conversation language is resolved by `resolveConversationLanguage` (`operatorRuntime.ts:212-224`).
  - Uzbek is collapsed to `uz`, and unknown falls back to `en`.
  - In history, only `uz`/`ru`/`en` are carried forward, not `zh` (:218-219).
  - Fixed replies are localised via `localized(uz, ru, en, zh=en)` (:258-290, :441).
- **Customer-facing agent replies** use the customer's detected language and the profile's `preferredLanguage` (`salesEngine.service.ts:456`) **[inferred from call site]**.
- **Knowledge-test answers** are also language-detected (`companyKnowledgeTest.service.ts:115,137`).

## 7. Sessions

### Model and lifecycle

- **Model** (`models/Session.ts:5-33`):
  - `status`: `active | revoked | expired`
  - `clientType`: `web | desktop | mobile | admin`
  - `deviceId`, `refreshTokenFamilyId`, `refreshTokenGeneration`
  - `currentRefreshTokenHash`, plus `rotatedRefreshTokenHashes` (last 20)
  - `expiresAt` (refresh TTL `AUTH_REFRESH_TOKEN_TTL_SECONDS`, default 30 days; access TTL `AUTH_ACCESS_TOKEN_TTL_SECONDS`, default 15 min; `config/auth.ts:100-114`)
  - IP and UA are stored only as HMAC hashes
  - **There is no TTL index.**
- **Login, OAuth and pairing always create a new session row** (`session.service.ts:30-73`). Call sites: `auth.service.ts:231,324`, `googleOAuth.service.ts:205,284`, `desktop.pairing.service.ts:170`.
- **Refresh rotates within the same session.** It does not create a new session (`session.service.ts:184-218`): a conditional update on the current hash and generation, which increments the generation and pushes the old hash.
- **Reuse detection:** an old token, or losing a concurrent refresh race, revokes the whole family (= that one session) (:143-167, :219-238). Multiple tabs refreshing at the same time can log the user out, which leads to a re-login and a new session.
- **Expiry is lazy.** Status becomes `expired` only when that session's token is presented again (:127-133, :286-291). There is no cleanup job; only `scripts/process-account-lifecycle.ts` exists, and it covers deletions.

### Revocation paths

- logout: `revokeSessionByToken` (:329-338)
- logout-all: `auth.routes.ts:192-200`
- revoke one session: `account.sessions.service.ts:37-54`
- revoke others / revoke all: :56-100
- password change/reset
- device revoke: `session.service.ts:452-476`, `desktop.devices.service.ts:31-105`
- account deletion

### How "active" is reported

- `GET /api/v1/account/sessions` (`account.sessions.service.ts:10-35`) and `GET /api/v1/auth/sessions` (`session.service.ts:406-423`) return **every** session ever created, with the raw `status`.
- `GET /api/v1/account/security` counts `status:'active' AND revokedAt:null AND expiresAt>now` (`account.profile.service.ts:74-79`).

### Root cause of "79 active browser sessions" [inferred: data not inspected]

Three things combine:
- Every web login (password, email code, Google) inserts a session. Nothing revokes the browser's previous session; the login route never reads the old refresh cookie (`auth.routes.ts:104-113`).
- Sessions abandoned by cookie overwrite, cleared storage, or a different browser never transition out of `active`, because expiry is lazy and there is no TTL.
- The list endpoint returns them with `status:'active'` even after `expiresAt`, and the UI counts that field.

Desktop re-pairs add more rows, since earlier sessions for the device are not revoked. The summary endpoint would show a smaller number than the list.

## 8. Devices

### Model and stable identity

- **Model** (`models/Device.ts:6-56`).
- **Stable identifier:** `installationIdHash` = HMAC(`AUTH_TOKEN_HASH_PEPPER`, `desktop-installation:<client installationId>`) (`desktop.pairing.service.ts:40`, `session.service.ts:495-497`).
  - It is unique per `{clientType, installationIdHash}` globally (`Device.ts:53-56`).
  - It is only as stable as the client's persisted installationId.
  - **There is no hardware or machine ID.**
- `devicePublicId` is random per row (`dd_…` / `legacy_…`).

### Creation paths

- **Desktop pairing** (`desktop.pairing.service.ts:264-310`): reuses the row with the same installationIdHash. If that row is revoked or blocked, it **throws** `DEVICE_REVOKED` / `DEVICE_BLOCKED` (:276-280), so re-pairing that machine requires a new installationId, which creates a new row.
- **Login with a `device` payload** (`session.service.ts:490-538`):
  - with `installationId`: upserts by user + type + hash
  - **without it: creates a new row every login** (:498-500)
  - The web example in `docs/frontend-auth-integration.md:154-159` sends `clientType:'web'` device metadata.
- **Legacy `POST /v1/devices/activate`:** always creates a new row with `clientType:null` (`devices/device.routes.ts:106-121`).

### Lists vs. summary

| Endpoint | Filter |
|---|---|
| `GET /api/v1/account/devices` (`desktop.devices.service.ts:5-29`) | `clientType:'desktop'`, any status |
| `GET /api/v1/auth/devices` (`session.service.ts:425-450`) | `clientType != null`, any status, includes web/mobile |
| `GET /v1/devices/workspaces/:id` (`device.routes.ts:142-152`) | workspace, any status, includes legacy |
| `GET /api/v1/account/security` → `activeDesktopDeviceCount` (`account.profile.service.ts:80-85`) | `clientType:'desktop'`, `status:'active'`, `revokedAt:null` |

### Root cause of "1 computer = 7 devices, summary 0 Desktop" [inferred]

Re-pairing after a revoke forces a new installationId, which creates a new row; reinstalling or resetting the app data does the same. Logins without an installationId also mint rows.

The list shows every status (and, via `/auth/devices`, web-typed rows), while the summary counts only active desktop rows. So the 7 rows are revoked or non-active desktop rows and/or web/mobile rows, and none is an active desktop device.

**Fix:**
- Allow an approved re-pair to reactivate the same installation row.
- Require `installationId`.
- Filter lists to active rows by default and use the same predicate in the summary.
- Group by `installationIdHash`.
