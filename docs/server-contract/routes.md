# YDeck API server: HTTP route inventory

This is a read-only static audit. Routes were extracted from the TypeScript AST of every `src/modules/**/*.routes.ts` file and then checked by hand against `src/app.ts` and the handler code. Nothing was executed against a database or a provider. Anything marked **[inferred]** comes from reading the code (mainly mount order), not from running it.

"Used by web" comes from matching method plus path pattern against `docs/web-console/data-and-functions.md`, which lists 38 grouped endpoints that expand to 51 method+path pairs. All 51 matched a server route.

## Totals

| Metric | Count |
|---|---|
| Route registrations (router-level `get/post/put/patch/delete`, with `for…of` loops expanded) | **523** |
| Plus app-level entries: `GET /health`, static `/assets/report-templates/*`, Socket.IO `/realtime` | 3 |
| Exposed method+path combinations (registrations × mount prefixes; many routers are mounted on both `/api/v1` and `/v1`) | **818** |
| Registrations used by the web console | **51** |
| Registrations reached only indirectly by the browser (OAuth redirects/callback pages) | 4 |
| Registrations **not** used by the web | **468** (+3 app-level) |

Per module (registrations / used by web): account 18/10 · auth 26/12 · billing 11/6 · workspaces 14/6 · desktop 101/4 · salesOperator 114/13 · admin 24/0 · adminBilling 10/0 · adminDesktop 21/0 · adminIntelligence 31/0 · skillPacks admin 13/0 · commercial 5/0 · compat 40/0 · cloud 12/0 · decks 18/0 · devices (legacy) 7/0 · integrations 4/0 · packs 13/0 · reportIntelligence 15/0 · reportDocument 21/0 · reportTemplates 2/0 · user 2/0 · publicAsset 1/0.

## Notable observations

1. **The `/v1` mount order puts public and webhook routes behind auth [inferred].** `decksRouter` is mounted at `/v1` (app.ts:136) and calls `decksRouter.use(requireUser)` with no path (decks.routes.ts:67). Every `/v1/*` request that is still unhandled at that point passes through it. That includes `packsRouter` (app.ts:137), `/v1/billing` (app.ts:138), `/v1/integrations` (app.ts:139), `/v1/admin` (app.ts:140) and `/v1/cloud` (app.ts:141). As a result:
   - The public catalogue routes `/v1/templates`, `/v1/plugins`, `/v1/design-templates/*` and `/v1/design-systems/*` need a Bearer token. `designTemplateCatalog.service.ts:254,341` emits `/v1/design-templates/...` thumbnail and preview URLs that an `<img>` cannot authenticate.
   - `/v1/billing/plans` needs a token, but `/api/v1/billing/plans` does not.
   - `POST /v1/integrations/telegram/webhook` gets 401 before its secret check runs, so the legacy Telegram linking webhook is unreachable for Telegram.
   - Tests mount routers in isolation, so they do not catch this (e.g. tests/commercial-foundation.test.ts:348-349).
2. **Compat deck mutations only check read permission.** `loadCompatDeck` → `loadProject` asserts `deck.read` only (apiCompat.routes.ts:947-978). It is reused for `PATCH /api/decks/:deckId/outline` (540), `POST …/approve` (565) and `POST …/cancel` (577). A workspace viewer can change outline/approval state and cancel jobs. The native equivalent asks for `job.update` (decks.routes.ts:320-327).
3. **Compat source mutations only check `workspace.read`.** `DELETE /api/sources/:id` (351) and `POST /api/sources/:id/resolve|search` (369, 391) call `resolveWorkspaceId(..)` without a permission, so the default `'workspace.read'` applies (apiCompat.routes.ts:982-1010). Upload, by contrast, requires `asset.create` (249-253).
4. **Compat admin uses a legacy flag.** `/api/admin/cloud-providers` (GET, and POST `/test`) is gated only by the legacy `req.auth.isAdmin` flag (apiCompat.routes.ts:229-235). It skips `requireAdmin` and `requireAdminPermission('system.read' | 'system.providers.test')` and the admin session audit, which the canonical `/api/v1/admin/cloud-providers[/test]` routes use (admin.routes.ts:618, 628; admin.middleware.ts:17-33).
5. **Compat render skips entitlement checks.** `POST /api/render/export-pptx-editable` and `/api/render/html` (apiCompat.routes.ts:709, 714; `createRenderJob` 863-880) never call `assertEntitlement`. The cloud export route does check `pptx_export` / `html_export` (cloud.routes.ts:872-874). Compat render jobs also live in an in-process `Map` (apiCompat.routes.ts:79), so they are lost on restart and not shared across instances.
6. **Several Sales Operator routes that mutate or are costly only require `workspace.read`.** These are `POST …/invoke` (salesOperator.routes.ts:387), `POST …/operator/conversations` (393), `POST …/company-knowledge/test` (479), `POST …/knowledge/search` (529) and `POST …/extensions/instagram-social-intelligence/shared-content/analysis` (461). For `invoke`, `sales_operator.manage` is enforced only when `allowMutations` is set **and** a text heuristic `isExplicitSalesOperatorAction(message)` matches (389). The Socket.IO path has the same gate (realtime/salesOperator.socket.ts:155-157).
7. **Branding has two different permission requirements.** `PATCH /v1/user/settings` and `PATCH /api/user/settings` write `WorkspaceBranding` with only `preference.update` (user.routes.ts:57, 77-83; apiCompat.routes.ts:169-177). The canonical `PATCH /api/v1/workspaces/:id/branding` requires `branding.update` (workspace.routes.ts:216).
8. **The default workspace is resolved in two different ways.** Cloud, compat, user and legacy device routes fall back to the user's *first membership by `createdAt`* (cloud.routes.ts:990-1006; apiCompat.routes.ts:997-1010; user.routes.ts:104-114; device.routes.ts:285-296). `/api/v1/workspaces/current/*` uses the session's `activeWorkspaceId` instead (middleware/workspace.ts:45-61 → workspace.service.ts:137-140). The same user can therefore hit different workspaces depending on the route family.
9. **Legacy device pairing skips a membership check before resolving the workspace.** `POST /v1/devices/pairing-codes` accepts any `workspaceId` string without a membership check (device.routes.ts:285-289). It then asserts `device.create` (device.routes.ts:58), so this is safe but ordered unusually.
10. **Reads and writes use different checks.** Read paths use `assertWorkspaceMembershipPermission`, which checks membership and role only. That function skips the personal-workspace foreign-member and suspension checks that `assertWorkspacePermission` performs (workspace.service.ts:66-123). This applies to decks (decks.routes.ts:329-338), cloud (cloud.routes.ts:1133-1137), compat and user.
11. **The legacy Telegram webhook fails open.** If `env.telegramWebhookSecret` is unset, the secret check is skipped. The comparison is a plain `!==`, not constant-time (integrations.routes.ts:82-85). Link codes are kept in an in-process `Map` (integrations.routes.ts:16-23).
12. **There are many duplicate and alias routes:**
    - `/register` = `/email/register` and `/login` = `/email/login` (auth.routes.ts:82-83, 113-114). `/password/forgot` and `/password/reset` are aliases too (125, 145).
    - `GET /api/v1/me` = `GET /api/v1/auth/me` = `GET /api/auth/me` (auth.routes.ts:345, 328; apiCompat.routes.ts:125).
    - Sessions: `/api/v1/auth/sessions` vs `/api/v1/account/sessions`.
    - Devices: `/api/v1/auth/devices` vs `/api/v1/account/devices`.
    - Password change: `/api/v1/auth/email/change-password` (the web uses this one) vs `/api/v1/account/password/change`.
    - Plans: `/api/v1/plans` vs `/api/v1/billing/plans` (different shapes, billing.routes.ts:58 vs 64).
    - Subscription: `/api/v1/billing/workspaces/:id/subscription` (commented "Compatibility read", billing.routes.ts:117) vs `/api/v1/workspaces/:id/billing` vs `/api/v1/workspaces/current/subscription`.
    - Account deletion: `DELETE /api/v1/account` = `POST /api/v1/account/deletion/request` (account.routes.ts:131-132).
    - Projects: `/v1/projects` = `/v1/decks/projects` = `/v1/decks` (decks.routes.ts:70, 96, 105).
    - Three deck APIs exist side by side: `/api/decks/*` (compat), `/v1/decks|projects|jobs` (decks) and `/v1/cloud/decks/*` (cloud).
    - Two device systems: legacy `x-device-token` `/v1/devices/*` (middleware/auth.ts:128-154) and desktop sessions `/api/v1/desktop/*`.
    - Admin skill packs: `/agent-packages/releases*` vs `/releases*` (skillPacks/admin.routes.ts:68-150 vs 164-274).
    - Desktop `/api/v1/desktop/agents/:packageId/*` (~70 routes) mirrors `/api/v1/workspaces/:id/sales-operator/*` for device-bound sessions.
13. **Prefix inconsistency.** Routers are mounted on both `/api/v1` and `/v1` (app.ts:107-145), but not all of them: desktop, account, report-templates, plans and internal exist only under `/api/v1`. Decks, packs, cloud, integrations, user, devices and assets exist only under `/v1`. Mount order also differs between the two prefixes (workspaceBillingRouter comes before workspaceRouter on `/api/v1`, after it on `/v1`).
14. **Pagination does not match the web's `Page<T>` type.** The web expects `{items, page, limit, total, hasNextPage}`. No server route returns `hasNextPage`; the offset helpers return `totalPages` instead (see Conventions).
15. **Some web-listed calls have no consumer, and some web data has no listed call.** Web-listed `GET …/sales-operator/overview|runtime|configuration` are fetched and their responses discarded, per gaps.md. The invoices endpoint `GET /api/v1/workspaces/:id/billing/invoices` (billing.routes.ts:128) is not in the web's endpoint list, although `PublicInvoice` is modelled there, so it is marked "no".

## Conventions

### Error envelope (three shapes)
- **Global** (middleware/error.ts:19-38): `{ "error": { "code", "message", "details", "requestId", "retryable" } }`. `retryable` is `status >= 500 || status === 429` (error.ts:13-15). Unhandled errors return `{ error: { code: "INTERNAL", message: "Internal server error", requestId, retryable } }`. 404 uses `ApiError.notFound('Route not found')` (error.ts:5-7). Errors are thrown as `ApiError(status, code, message, details?)` (lib/errors.ts:1-38). Zod failures become `400 BAD_REQUEST "Validation failed"` with `details = issues` (lib/validate.ts:15-16).
- **Desktop** (desktop.routes.ts:198-218, applied at 1365 and 1408): `{ error: { code, message, retryable, requestId, details? } }`, with codes remapped by `mapDesktopErrorCode` (desktop.routes.ts:1542-1554), e.g. `BAD_REQUEST→INVALID_REQUEST`, `AUTH_REQUIRED→AUTHENTICATION_REQUIRED`.
- **Legacy devices** (device.routes.ts:274-281): `{ success: false, error: "<CODE>", message }`.
- **Sales Operator** keeps the global shell but puts `{ retryable, remediation, correlationId }` inside `details` (salesOperator/errors.ts:98-110).
- **Rate-limit 429 responses vary by limiter:**
  - auth: `{error:{code:"AUTH_RATE_LIMITED",message}}` (auth.routes.ts:396-402)
  - account: `ACCOUNT_RATE_LIMITED` (account.routes.ts:181-185)
  - desktop: includes `retryable` and `requestId` (desktop.routes.ts:1531-1539)
  - global, billing, sales-operator and report limiters use the express-rate-limit default body **[inferred]**: plain text, not JSON.

### Pagination (no shared `Page<T>` helper)
- **Admin offset pages:** `adminPage()` → `{items, page, limit, total, totalPages}` (admin/admin.pagination.ts:28-40). The type is `AdminPage<T>` (admin/admin.contracts.ts:75-81).
- **Billing invoices:** the same offset shape is built inline (billing.routes.ts:136).
- **Sales Operator cursor pages:** `cursorPage()` → `{items, page: {hasMore, nextCursor}}`. The cursor is a base64url `{at,id}` (salesOperator/pagination.ts:10-37). It is also built ad hoc in operations.service.ts:145, 198, 368 and salesEngine.service.ts:152, 318.
- **Decks:** `{projects, nextCursor}`, where the cursor is an ISO `updatedAt` (decks.routes.ts:535-540). Compat: `{decks, nextCursor}` (apiCompat.routes.ts:498).
- **Report templates:** `nextCursor` offset cursor (reportTemplates/reportTemplate.service.ts:60).

### Revision / optimistic concurrency
- Only Report Intelligence documents use it. Request bodies carry `expectedRevision` (document.routes.ts:42-43; document/schemas.ts:94, 106, 111). A mismatch returns `409 CONFLICT` (document.service.ts:111, 136, 159; renderOperation.service.ts:35).
- Sales Operator models increment a `revision` field server-side (companyKnowledge.service.ts:466, 478; operations.service.ts:273, 479). No route accepts an expected revision, so the web's `SalesChannelConnection.revision` is informational only.
- No `ETag` / `If-Match` usage, except one `ETag` response header on report templates (reportTemplate.routes.ts:52).

### Idempotency
- The **`Idempotency-Key` header** is required (≤240 chars) on `POST …/report-intelligence/runs` (reportIntelligence.routes.ts:32-33) and on document render/export (document.routes.ts:119-120, 130-131).
- Elsewhere the key travels **in the body**:
  - billing checkout `idempotencyKey` is 16-160 chars, `[A-Za-z0-9._:-]` (billing.routes.ts:26, 34; billing.service.ts:146)
  - desktop/sales-operator manager message and edit-and-send use `idempotencyKey` (desktop.routes.ts:678, 747)
- There is no generic idempotency middleware.

### Rate limiters
- **Global:** 300/min per IP (app.ts:80-87).
- **Auth:** keyed on IP + sha256(email) + sha256(installationId) (auth.routes.ts:65-71, 375-404).
  - register 5/15m
  - code request 5/15m, code verify 10/15m
  - password 10/15m, reset 5/15m
  - OAuth 20/15m
  - refresh 60/15m
- **Account:** keyed on userId + IP (account.routes.ts:32-35, 174-186). read 180/15m, profile 30/15m, sensitive 10/15m, export 5/24h.
- **Desktop:** keyed on IP (desktop.routes.ts:178-184).
  - pairing start/decision/exchange 10/min, pairing poll 60/min
  - session mutation 30/min, read 120/min
  - version-check limit from env
- **Other modules:**
  - billing mutations: 20/min (billing.routes.ts:50-55)
  - Sales Operator: webhook 600/min, mutation 120/min (salesOperator.routes.ts:168-169)
  - Report Intelligence: mutation 30/min (reportIntelligence.routes.ts:19; document.routes.ts:45), render 10/min (document.routes.ts:46)
  - legacy devices: activate 5/min, heartbeat 60/min (device.routes.ts:48-49)
- Admin, cloud, decks, compat and packs routes have only the global limiter.

### Auth middleware
- `requireAuth` ≡ `requireUser`: Bearer access token. It returns 403 `ACCOUNT_DELETION_PENDING` except on an allow-list (middleware/auth.ts:57-94).
- `requireDevice`: legacy `x-device-token` (auth.ts:129-154).
- `requireAdmin` then `requireAdminPermission(p)` (admin/admin.middleware.ts:17-45). `requireAdmin` is applied router-wide in admin.routes.ts:49 and commercial.routes.ts:50.
- Workspace scoping:
  - `requireWorkspacePermission(p)` uses `:workspaceId` (middleware/workspace.ts:24-43)
  - `resolveSelectedWorkspace(p)` uses the session's active workspace (workspace.ts:45-61)
  - `requireWorkspaceRole` is defined but unused by routes (workspace.ts:64-74)
- Desktop-only guards: `requireDesktopSession` (`clientType==='desktop'` with a deviceId) and `requireBrowserApprovalSession` (`clientType==='web'`) (desktop.routes.ts:1425-1439).
- Desktop agent routes enforce workspace permissions in the service layer, not as middleware (`resolveCloudAgentContext`, skillPacks/desktopCloudAgent.service.ts:796-808).
- Web refresh/logout use a cookie plus a double-submit CSRF header and an Origin allow-list (auth/authTransport.ts:58-72).

### Naming style
- Paths are kebab-case (`/password-reset`, `/revoke-others`, `/return-to-agent`). Path params are camelCase (`:workspaceId`, `:connectionId`).
- Actions are expressed as `POST /resource/:id/<verb>` sub-paths (pause/resume/test/refresh/approve/cancel/retry) rather than state PATCHes.
- Workspace-scoped resources are nested under `/workspaces/:workspaceId/<module>/…`.
- Responses are mixed. Newer modules return bare objects. Compat and cloud wrap results in `{success: true, …}` (e.g. cloud.routes.ts:743-797; apiCompat.routes.ts:654). Legacy devices return `{success}`.

### Realtime and streaming
- **Socket.IO** at path `/realtime` (realtime/socket.ts:23-46). The token comes from `handshake.auth.token` or a Bearer header (socket.ts:115-123). Events:
  - `deck:subscribe` / `deck:unsubscribe`, with a `job.read` membership check (socket.ts:51-93, 128-139)
  - `sales-operator:invoke|cancel` (salesOperator.socket.ts:91-106)
  - `company-knowledge-test:invoke|cancel` (companyKnowledgeTest.socket.ts:60-73)
- **SSE:** `GET /v1/jobs/:jobId/events` (decks.routes.ts:379) and `GET /api/decks/:deckId/events` (apiCompat.routes.ts:617).

## App-level routes (src/app.ts)

| Method | Path | Line | Auth | Notes | Web |
|---|---|---|---|---|---|
| GET | `/health` | app.ts:89-91 | none | `{status:'ok', time}` | no |
| GET (static) | `/assets/report-templates/*` | app.ts:93-103 | none | `express.static(public/assets/report-templates)`, immutable 365d, nosniff | no |
| WS | `/realtime` (Socket.IO) | server.ts:20 → realtime/socket.ts:23-26 | Bearer access token at handshake | see Conventions → Realtime | no (not in data-and-functions.md) |

Raw-body mounts are registered **before** `express.json` so that signatures can be verified (app.ts:69-74). These are `/api/v1/billing/webhooks`, `/v1/billing/webhooks`, `/webhooks/sales-operator` and `/oauth/sales-operator/meta`.

## Route tables by module

Column notes:
- **Line** is the registration line in the module file named in the heading.
- **Auth** shows effective router-level and route-level middleware.
- **Permission** shows middleware plus in-handler checks. Permission literals found in the handler are in brackets.
- Helper defaults:
  - decks `loadProjectWithAccess`→`deck.read`, `loadJobWithAccess`→`job.read` (decks.routes.ts:299-327)
  - cloud `loadCloudProjectForUser`→`deck.read`, `loadCloudJobForUser`→`job.read`, `resolveWorkspaceId`→`deck.create` (cloud.routes.ts:990-1006, 1120-1165)
  - compat `loadCompatDeck`→`deck.read`, `resolveWorkspaceId`→`workspace.read`, `startCompatGeneration`→`deck.create`, `createRefineJob`→`job.create`, `createRenderJob`→`deck.read` (apiCompat.routes.ts:765-1020)
- **Response** is the function or object the handler returns, detected heuristically. A number prefix is an explicit status code.
- **Validation:** "(inline)" means `schema.safeParse` inside the handler, not the `validate()` middleware.

### account/account — `src/modules/account/account.routes.ts`

Mounted at: `/api/v1/account` (router(s): accountRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/account/profile` | 39 | requireAuth | — | — | {data} | **yes** |
| PATCH | `/api/v1/account/profile` | 44 | requireAuth | — | updateAccountProfileSchema | {data,req.body)} | **yes** |
| GET | `/api/v1/account/security` | 54 | requireAuth | — | — | {data} | **yes** |
| POST | `/api/v1/account/email/change/start` | 59 | requireAuth | — | startEmailChangeSchema | 202 startAccountEmailChange() | no |
| POST | `/api/v1/account/email/change/confirm` | 67 | requireAuth | — | confirmEmailChangeSchema | {data,req.body.code)} | no |
| POST | `/api/v1/account/email/change/cancel` | 75 | requireAuth | — | — | 204 | no |
| POST | `/api/v1/account/password/change` | 80 | requireAuth | — | changeAccountPasswordSchema | 204 | no |
| POST | `/api/v1/account/password/set` | 89 | requireAuth | — | setAccountPasswordSchema | 204 | **yes** |
| GET | `/api/v1/account/sessions` | 99 | requireAuth | — | — | {sessions} | **yes** |
| DELETE | `/api/v1/account/sessions/:sessionId` | 103 | requireAuth | — | sessionParamsSchema (params) | 204 | **yes** |
| POST | `/api/v1/account/sessions/revoke-others` | 113 | requireAuth | — | — | {revokedCount} | **yes** |
| POST | `/api/v1/account/sessions/revoke-all` | 116 | requireAuth | — | revokeAllSessionsSchema | {revokedCount} | **yes** |
| DELETE | `/api/v1/account/` | 131 | requireAuth | — | requestDeletionSchema | via requestDeletionHandler | **yes** |
| POST | `/api/v1/account/deletion/request` | 132 | requireAuth | — | requestDeletionSchema | via requestDeletionHandler | no |
| POST | `/api/v1/account/deletion/cancel` | 133 | requireAuth | — | — | cancelAccountDeletion() | **yes** |
| POST | `/api/v1/account/export/request` | 137 | requireAuth | — | — | 202 requestAccountExport() | no |
| GET | `/api/v1/account/export/:exportId` | 140 | requireAuth | — | exportParamsSchema (params) | getAccountExport() | no |
| GET | `/api/v1/account/export/:exportId/download` | 149 | requireAuth | — | exportParamsSchema (params) | raw body (send) | no |

### admin/admin — `src/modules/admin/admin.routes.ts`

Mounted at: `/api/v1/admin`, `/v1/admin` (router(s): adminRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/admin/users`<br>`/v1/admin/users` | 105 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('users.read') | — | adminPage() | no |
| GET | `/api/v1/admin/users/:id`<br>`/v1/admin/users/:id` | 137 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('users.read') | — | {user,sessions,count,lastUsedAt} | no |
| PATCH | `/api/v1/admin/users/:id`<br>`/v1/admin/users/:id` | 173 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('users.update') | updateUserSchema | {user,sessionsRevoked} | no |
| POST | `/api/v1/admin/users/:userId/disable`<br>`/v1/admin/users/:userId/disable` | 190 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('users.update') | reasonSchema | {ok,user,sessionsRevoked} | no |
| GET | `/api/v1/admin/workspaces`<br>`/v1/admin/workspaces` | 208 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('workspaces.read') | — | adminPage() | no |
| GET | `/api/v1/admin/workspaces/:id`<br>`/v1/admin/workspaces/:id` | 251 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('workspaces.read') | — | {workspace,owner,members} | no |
| PATCH | `/api/v1/admin/workspaces/:id/status`<br>`/v1/admin/workspaces/:id/status` | 283 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('workspaces.suspend') | updateWorkspaceStatusSchema | {workspace} | no |
| GET | `/api/v1/admin/workspaces/:id/members`<br>`/v1/admin/workspaces/:id/members` | 304 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('members.read') | — | adminPage() | no |
| GET | `/api/v1/admin/plans`<br>`/v1/admin/plans` | 329 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('plans.read') | — | adminPage() | no |
| POST | `/api/v1/admin/plans`<br>`/v1/admin/plans` | 347 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('plans.update') | createPlanSchema | 201 plan.toJSON() | no |
| POST | `/api/v1/admin/plans/:planId/versions`<br>`/v1/admin/plans/:planId/versions` | 358 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('plans.update') | createPlanVersionSchema | 201 {...version.toJSON,entitlements} | no |
| PATCH | `/api/v1/admin/plans/:planId/versions/:versionId/retire`<br>`/v1/admin/plans/:planId/versions/:versionId/retire` | 381 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('plans.update') | reasonSchema | version.toJSON() | no |
| GET | `/api/v1/admin/entitlements`<br>`/v1/admin/entitlements` | 398 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('entitlements.read') | — | {...adminPage,pagination,total),assignments} | no |
| PATCH | `/api/v1/admin/entitlements/:planVersionId/:entitlementKey`<br>`/v1/admin/entitlements/:planVersionId/:entitlementKey` | 418 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('entitlements.update') | updateEntitlementSchema | via asyncHandler() | no |
| GET | `/api/v1/admin/subscriptions`<br>`/v1/admin/subscriptions` | 442 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('subscriptions.read') | — | adminPage() | no |
| GET | `/api/v1/admin/usage`<br>`/v1/admin/usage` | 489 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('usage.read') | — | {...adminPage,pagination,total),period,totals} | no |
| GET | `/api/v1/admin/security-events`<br>`/v1/admin/security-events` | 525 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('audit.read') | — | adminPage() | no |
| GET | `/api/v1/admin/devices`<br>`/v1/admin/devices` | 564 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('devices.read') | — | adminPage() | no |
| POST | `/api/v1/admin/devices/:deviceId/revoke`<br>`/v1/admin/devices/:deviceId/revoke` | 581 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('devices.update') | reasonSchema | {ok} | no |
| GET | `/api/v1/admin/system/status`<br>`/v1/admin/system/status` | 597 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('system.read') | — | {status,database} | no |
| GET | `/api/v1/admin/models/status`<br>`/v1/admin/models/status` | 606 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('system.read') | — | getCloudModelStatus() | no |
| GET | `/api/v1/admin/models`<br>`/v1/admin/models` | 611 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('system.read') | — | {active,model,mode} | no |
| GET | `/api/v1/admin/cloud-providers`<br>`/v1/admin/cloud-providers` | 618 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('system.read') | — | {mode,activeProvider,providers} | no |
| POST | `/api/v1/admin/cloud-providers/test`<br>`/v1/admin/cloud-providers/test` | 628 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('system.providers.test') | cloudTestSchema | {ok,status} | no |

### assets/publicAsset — `src/modules/assets/publicAsset.routes.ts`

Mounted at: `/v1/assets` (router(s): publicAssetRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/v1/assets/images/:fileId` | 21 | none | — | — | raw body (send) | no |

### auth/auth — `src/modules/auth/auth.routes.ts`

Mounted at: `/api/v1/auth`, `/v1/auth`, `/api/v1` (router(s): authRouter, currentUserRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| POST | `/api/v1/auth/email/register`<br>`/v1/auth/email/register` | 82 | none | — | registerSchema | 201 result | **yes** |
| POST | `/api/v1/auth/register`<br>`/v1/auth/register` | 83 | none | — | registerSchema | 201 result | no |
| POST | `/api/v1/auth/email/request-code`<br>`/v1/auth/email/request-code` | 85 | none | — | requestEmailCodeSchema | 202 result | **yes** |
| POST | `/api/v1/auth/email/verify-code`<br>`/v1/auth/email/verify-code` | 95 | none | — | verifyEmailCodeSchema | via asyncHandler() | **yes** |
| POST | `/api/v1/auth/email/login`<br>`/v1/auth/email/login` | 113 | none | — | loginSchema | via asyncHandler() | **yes** |
| POST | `/api/v1/auth/login`<br>`/v1/auth/login` | 114 | none | — | loginSchema | via asyncHandler() | no |
| POST | `/api/v1/auth/email/password-reset/request`<br>`/v1/auth/email/password-reset/request` | 116 | none | — | requestPasswordResetSchema | 202 {status,...result} | **yes** |
| POST | `/api/v1/auth/password/forgot`<br>`/v1/auth/password/forgot` | 125 | none | — | requestPasswordResetSchema | 202 {status,...result} | no |
| POST | `/api/v1/auth/email/password-reset/confirm`<br>`/v1/auth/email/password-reset/confirm` | 144 | none | — | resetPasswordSchema | 204 | **yes** |
| POST | `/api/v1/auth/password/reset`<br>`/v1/auth/password/reset` | 145 | none | — | resetPasswordSchema | 204 | no |
| POST | `/api/v1/auth/email/change-password`<br>`/v1/auth/email/change-password` | 147 | requireAuth | owner-scoped by userId | changePasswordSchema | 204 | **yes** |
| POST | `/api/v1/auth/refresh`<br>`/v1/auth/refresh` | 162 | none — refresh token (cookie + CSRF via assertCookieCsrf, or body) | in-handler: assertCookieCsrf | refreshSchema | publicTokenResponse() | **yes** |
| POST | `/api/v1/auth/logout`<br>`/v1/auth/logout` | 181 | none — refresh token (cookie + CSRF, or body) | in-handler: assertCookieCsrf | refreshSchema | 204 | **yes** |
| POST | `/api/v1/auth/logout-all`<br>`/v1/auth/logout-all` | 193 | requireAuth | — | — | 204 | **yes** |
| GET | `/api/v1/auth/sessions`<br>`/v1/auth/sessions` | 203 | requireAuth | — | — | {sessions,req.auth!.sessionId} | no |
| DELETE | `/api/v1/auth/sessions/:sessionId`<br>`/v1/auth/sessions/:sessionId` | 216 | requireAuth | — | sessionIdParamsSchema (params) | 204 | no |
| GET | `/api/v1/auth/devices`<br>`/v1/auth/devices` | 233 | requireAuth | — | — | {devices} | no |
| DELETE | `/api/v1/auth/devices/:deviceId`<br>`/v1/auth/devices/:deviceId` | 241 | requireAuth | — | deviceIdParamsSchema (params) | 204 | no |
| GET | `/api/v1/auth/google/start`<br>`/v1/auth/google/start` | 251 | none | — | googleStartQuerySchema (query) | 302 redirect | **yes** |
| GET | `/api/v1/auth/google/callback`<br>`/v1/auth/google/callback` | 264 | none | — | googleCallbackQuerySchema (query) | 200 302 redirect | indirect |
| POST | `/api/v1/auth/google/exchange`<br>`/v1/auth/google/exchange` | 287 | none | — | googleCallbackQuerySchema | 202 publicTokenResponse() | no |
| POST | `/api/v1/auth/desktop/requests`<br>`/v1/auth/desktop/requests` | 302 | none | — | desktopRequestSchema | 201 result | no |
| POST | `/api/v1/auth/desktop/exchange`<br>`/v1/auth/desktop/exchange` | 315 | none | — | desktopExchangeSchema | publicTokenResponse() | no |
| GET | `/api/v1/auth/me`<br>`/v1/auth/me` | 328 | requireAuth | — | — | getMe() | no |
| PATCH | `/api/v1/auth/me`<br>`/v1/auth/me` | 336 | requireAuth | — | updateMeSchema | updateMe() | no |
| GET | `/api/v1/me` | 345 | requireAuth | — | — | currentUserResponse() | **yes** |

### billing/adminBilling — `src/modules/billing/adminBilling.routes.ts`

Mounted at: `/api/v1/admin/billing`, `/v1/admin/billing` (router(s): adminBillingRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/admin/billing/workspaces`<br>`/v1/admin/billing/workspaces` | 45 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.read') | — | adminPage() | no |
| GET | `/api/v1/admin/billing/workspaces/:workspaceId`<br>`/v1/admin/billing/workspaces/:workspaceId` | 72 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.read') | — | {summary,billingAccount,transitions} | no |
| POST | `/api/v1/admin/billing/workspaces/:workspaceId/reconcile`<br>`/v1/admin/billing/workspaces/:workspaceId/reconcile` | 84 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.reconcile') | reasonSchema | result | no |
| GET | `/api/v1/admin/billing/webhook-events`<br>`/v1/admin/billing/webhook-events` | 91 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.read') | — | adminPage() | no |
| GET | `/api/v1/admin/billing/webhook-events/:eventId`<br>`/v1/admin/billing/webhook-events/:eventId` | 105 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.read') | — | event.toJSON() | no |
| POST | `/api/v1/admin/billing/webhook-events/:eventId/replay`<br>`/v1/admin/billing/webhook-events/:eventId/replay` | 113 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.webhooks.replay') | reasonSchema | {ok,status} | no |
| GET | `/api/v1/admin/billing/price-mappings`<br>`/v1/admin/billing/price-mappings` | 120 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.read') | — | adminPage() | no |
| POST | `/api/v1/admin/billing/price-mappings`<br>`/v1/admin/billing/price-mappings` | 133 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.manage') | createMappingSchema | 201 safePriceMapping() | no |
| PATCH | `/api/v1/admin/billing/price-mappings/:mappingId`<br>`/v1/admin/billing/price-mappings/:mappingId` | 160 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.manage') | updateMappingSchema | safePriceMapping() | no |
| GET | `/api/v1/admin/billing/subscriptions/:subscriptionId/history`<br>`/v1/admin/billing/subscriptions/:subscriptionId/history` | 172 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('billing.read') | — | {subscription,transitions} | no |

### billing/billing — `src/modules/billing/billing.routes.ts`

Mounted at: `/api/v1/plans`, `/api/v1/billing`, `/v1/billing`, `/api/v1/workspaces`, `/v1/workspaces`, `/api/v1/billing/webhooks`, `/v1/billing/webhooks` (router(s): publicPlanRouter, billingRouter, workspaceBillingRouter, billingWebhookRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/plans/` | 58 | none | — | — | listPublicPlans() | **yes** |
| GET | `/api/v1/billing/plans`<br>`/v1/billing/plans` | 64 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | plans.map() | no |
| POST | `/api/v1/billing/checkout`<br>`/v1/billing/checkout` | 76 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: requireBillingManage | checkoutSchema | 201 result | no |
| POST | `/api/v1/billing/portal`<br>`/v1/billing/portal` | 83 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: requireBillingManage | portalSchema | 201 result | **yes** |
| POST | `/api/v1/billing/subscription/change-plan`<br>`/v1/billing/subscription/change-plan` | 90 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: requireBillingManage | changePlanSchema | {ok} | **yes** |
| POST | `/api/v1/billing/subscription/cancel`<br>`/v1/billing/subscription/cancel` | 103 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: requireBillingManage | cancelSchema | {ok} | **yes** |
| POST | `/api/v1/billing/subscription/reactivate`<br>`/v1/billing/subscription/reactivate` | 110 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: requireBillingManage | reactivateSchema | {ok} | **yes** |
| GET | `/api/v1/billing/workspaces/:workspaceId/subscription`<br>`/v1/billing/workspaces/:workspaceId/subscription` | 118 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | requireWorkspacePermission('billing.read'); in-handler [billing.manage] | — | via asyncHandler() | no |
| GET | `/api/v1/workspaces/:workspaceId/billing`<br>`/v1/workspaces/:workspaceId/billing` | 124 | requireUser | requireWorkspacePermission('billing.read'); in-handler [billing.manage] | — | getWorkspaceBillingSummary() | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/billing/invoices`<br>`/v1/workspaces/:workspaceId/billing/invoices` | 128 | requireUser | requireWorkspacePermission('billing.manage') | — | {items,page,limit,total,totalPages} | no |
| POST | `/api/v1/billing/webhooks/:provider`<br>`/v1/billing/webhooks/:provider` | 140 | none — Stripe signature (`stripe-signature`, billing.routes.ts:144; stripeBillingProvider.ts:97) | — | — | result | no |

### cloud/cloud — `src/modules/cloud/cloud.routes.ts`

Mounted at: `/v1/cloud` (router(s): cloudRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/v1/cloud/agent/tools` | 127 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | {success,mode,totalAdvancedTools,returnedTools} | no |
| POST | `/v1/cloud/agent/message` | 173 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: assertWorkspaceMembershipPermission, resolveWorkspaceId, assertWorkspacePermission, assertGenerationAllowed [deck.read, job.create] | cloudAgentMessageSchema (inline) | 201 {success,mode,type,intent,message} | no |
| POST | `/v1/cloud/decks/generate` | 437 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: resolveWorkspaceId, assertGenerationAllowed | generateCloudDeckSchema (inline) | 201 {success,mode,projectId,deckId,jobId} | no |
| POST | `/v1/cloud/decks/:projectId/edit` | 534 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: assertWorkspacePermission, assertGenerationAllowed [job.create] | editCloudDeckSchema (inline) | 201 {success,mode,projectId,deckId,jobId} | no |
| POST | `/v1/cloud/jobs/:jobId/continue` | 617 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudJobForUser [job.update] | — | 202 {success,mode,action,projectId,jobId} | no |
| POST | `/v1/cloud/jobs/:jobId/retry` | 666 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudJobForUser [job.create] | — | 201 {success,mode,action,projectId,previousJobId} | no |
| DELETE | `/v1/cloud/decks/:projectId` | 725 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudProjectForUser [deck.delete] | — | 200 {success,mode,projectId,...result} | no |
| GET | `/v1/cloud/decks/:projectId` | 743 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudProjectForUser | — | {success,mode,projectId,deckId,project} | no |
| GET | `/v1/cloud/decks/:projectId/agent-session` | 798 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudProjectForUser | — | {success,mode,...session} | no |
| GET | `/v1/cloud/decks/:projectId/versions` | 814 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudProjectForUser | — | {success,mode,projectId,currentVersion,versions} | no |
| POST | `/v1/cloud/decks/:projectId/export` | 857 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: loadCloudProjectForUser, assertEntitlement [asset.create] | exportCloudDeckSchema (inline) | 201 {success,mode,projectId,deckId,exportId} | no |
| GET | `/v1/cloud/exports/:fileId/download` | 962 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | in-handler: assertWorkspaceMembershipPermission [asset.read] | — | raw body (send) | no |

### commercial/commercial — `src/modules/commercial/commercial.routes.ts`

Mounted at: `/api/v1/workspaces/current`, `/v1/workspaces/current`, `/api/v1/internal` (router(s): currentWorkspaceCommercialRouter, internalCommercialRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/workspaces/current/entitlements`<br>`/v1/workspaces/current/entitlements` | 24 | requireUser | resolveSelectedWorkspace('workspace.read') | — | resolveWorkspaceEntitlements() | no |
| GET | `/api/v1/workspaces/current/usage`<br>`/v1/workspaces/current/usage` | 32 | requireUser | resolveSelectedWorkspace('workspace.read') | — | getWorkspaceUsage() | no |
| GET | `/api/v1/workspaces/current/subscription`<br>`/v1/workspaces/current/subscription` | 41 | requireUser | resolveSelectedWorkspace('workspace.read') | — | resolveWorkspaceSubscription() | no |
| GET | `/api/v1/internal/plans` | 52 | requireUser + requireAdmin | requireAdminPermission('plans.read') | — | plans.map() | no |
| GET | `/api/v1/internal/workspaces/:workspaceId/usage` | 88 | requireUser + requireAdmin | requireAdminPermission('usage.read') | — | usage | no |

### compat/apiCompat — `src/modules/compat/apiCompat.routes.ts`

Mounted at: `/api` (router(s): apiCompatRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/auth/me` | 125 | requireUser | — | — | {success,authenticated,user,authenticated,userId} | no |
| PATCH | `/api/auth/me` | 147 | requireUser | — | updateMeSchema | updateMe() | no |
| GET | `/api/user/settings` | 156 | requireUser | in-handler: resolveWorkspaceId [preference.read] | — | buildSettings() | no |
| PATCH | `/api/user/settings` | 169 | requireUser | in-handler: resolveWorkspaceId [preference.update] | — | {success,settings} | no |
| GET | `/api/templates` | 217 | none | — | — | {templates,unknown>)} | no |
| GET | `/api/admin/cloud-providers` | 238 | requireUser + legacy `req.auth.isAdmin` check (apiCompat.routes.ts:229-235) | — | — | via proxyAdminCloudProviders() | no |
| POST | `/api/admin/cloud-providers/test` | 239 | requireUser + legacy `req.auth.isAdmin` check (apiCompat.routes.ts:229-235) | — | — | via proxyAdminCloudProviders() | no |
| POST | `/api/files/upload` | 244 | requireUser | in-handler: resolveWorkspaceId [asset.create] | — | 201 {success,fileId,sourceId,file,file} | no |
| GET | `/api/sources` | 319 | requireUser | in-handler: resolveWorkspaceId | — | {success,sources} | no |
| GET | `/api/sources/:id` | 332 | requireUser | in-handler: resolveWorkspaceId | — | {success,...detail} | no |
| DELETE | `/api/sources/:id` | 351 | requireUser | in-handler: resolveWorkspaceId | — | {success} | no |
| POST | `/api/sources/:id/resolve` | 369 | requireUser | in-handler: resolveWorkspaceId | — | {success,...result} | no |
| POST | `/api/sources/:id/search` | 391 | requireUser | in-handler: resolveWorkspaceId | — | {success,...result} | no |
| GET | `/api/sources/:id/pages/:n/image` | 414 | requireUser | in-handler: resolveWorkspaceId | — | raw body (send) | no |
| POST | `/api/decks/detect-intent` | 439 | requireUser | — | intentSchema (inline) | {success,intent} | no |
| POST | `/api/decks/generate` | 450 | requireUser | in-handler: startCompatGeneration | — | via startCompatGeneration() | no |
| POST | `/api/decks/generate-phased` | 455 | requireUser | in-handler: startCompatGeneration | — | via startCompatGeneration() | no |
| POST | `/api/decks/generate-from-file` | 460 | requireUser | in-handler: startCompatGeneration | — | via startCompatGeneration() | no |
| POST | `/api/decks/improve-from-file` | 465 | requireUser | in-handler: startCompatGeneration | — | via startCompatGeneration() | no |
| GET | `/api/decks` | 471 | requireUser | in-handler: readableWorkspaceIds | — | {decks,nextCursor} | no |
| GET | `/api/decks/:deckId/json` | 505 | requireUser | in-handler: loadCompatDeck | — | {deckId,deckJson} | no |
| GET | `/api/decks/:deckId/status` | 518 | requireUser | in-handler: loadCompatDeck | — | statusPayload() | no |
| GET | `/api/decks/:deckId/outline` | 526 | requireUser | in-handler: loadCompatDeck | — | {deckId,outline,status} | no |
| PATCH | `/api/decks/:deckId/outline` | 540 | requireUser | in-handler: loadCompatDeck | outlinePatchSchema (inline) | {success,deckId,outline} | no |
| POST | `/api/decks/:deckId/approve` | 565 | requireUser | in-handler: loadCompatDeck | — | {success,deckId,status} | no |
| POST | `/api/decks/:deckId/cancel` | 577 | requireUser | in-handler: loadCompatDeck | — | {success,deckId,status} | no |
| POST | `/api/decks/:deckId/agent-chat` | 596 | requireUser | in-handler: createRefineJob | — | via createRefineJob() | no |
| POST | `/api/decks/:deckId/slides/:slideNumber/rewrite` | 601 | requireUser | in-handler: createRefineJob | — | via createRefineJob() | no |
| POST | `/api/decks/:deckId/slides/:slideNumber/regenerate` | 606 | requireUser | in-handler: createRefineJob | — | via createRefineJob() | no |
| POST | `/api/decks/:deckId/translate` | 611 | requireUser | in-handler: createRefineJob | — | via createRefineJob() | no |
| GET | `/api/decks/:deckId/events` | 617 | requireUser | in-handler: loadCompatDeck | — | SSE stream | no |
| POST | `/api/decks/:deckId/export` | 654 | requireUser | in-handler: loadCompatDeck | — | {success,downloadUrl} | no |
| GET | `/api/decks/:deckId/download` | 665 | requireUser | in-handler: loadCompatDeck | — | raw body (send) | no |
| GET | `/api/decks/:deckId` | 689 | requireUser | in-handler: loadCompatDeck | — | deckMetadata() | no |
| GET | `/api/render/supported-types` | 697 | none | — | — | {supportedTypes,'html'],endpoints} | no |
| POST | `/api/render/export-pptx-editable` | 709 | requireUser | in-handler: createRenderJob | — | via createRenderJob() | no |
| POST | `/api/render/html` | 714 | requireUser | in-handler: createRenderJob | — | via createRenderJob() | no |
| GET | `/api/render/jobs/:exportId` | 716 | requireUser | in-handler: renderJobForUser | — | {success,...publicRenderJob} | no |
| GET | `/api/render/jobs/:exportId/download` | 725 | requireUser | in-handler: renderJobForUser | — | raw body (send) | no |
| GET | `/api/render/jobs/:exportId/preview` | 749 | requireUser | in-handler: renderJobForUser | — | raw body (send) | no |

### decks/decks — `src/modules/decks/decks.routes.ts`

Mounted at: `/v1` (router(s): decksRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/v1/projects` | 70 | requireUser | — | — | page | no |
| GET | `/v1/workspaces/:workspaceId/projects` | 79 | requireUser | requireWorkspacePermission('deck.read') | — | items.map() | no |
| GET | `/v1/decks` | 96 | requireUser | — | — | {...page,decks} | no |
| GET | `/v1/decks/projects` | 105 | requireUser | — | — | page | no |
| GET | `/v1/decks/workspaces/:workspaceId/projects` | 114 | requireUser | requireWorkspacePermission('deck.read') | — | items.map() | no |
| POST | `/v1/workspaces/:workspaceId/projects` | 129 | requireUser | requireWorkspacePermission('deck.create') | createProjectSchema | 201 project.toJSON() | no |
| GET | `/v1/projects/:projectId` | 148 | requireUser | in-handler: loadProjectWithAccess | — | detail | no |
| GET | `/v1/decks/:deckId` | 161 | requireUser | in-handler: loadProjectWithAccess | — | detail | no |
| GET | `/v1/decks/:deckId/json` | 174 | requireUser | in-handler: loadProjectWithAccess | — | responseArtifact | no |
| GET | `/v1/decks/:deckId/agent-session` | 193 | requireUser | in-handler: loadProjectWithAccess | — | session | no |
| PATCH | `/v1/projects/:projectId` | 209 | requireUser | in-handler: loadProjectWithAccess [deck.update] | updateProjectSchema | project.toJSON() | no |
| DELETE | `/v1/projects/:projectId` | 229 | requireUser | in-handler: loadProjectWithAccess [deck.delete] | — | 200 {success,projectId,...result} | no |
| DELETE | `/v1/decks/:deckId` | 242 | requireUser | in-handler: loadProjectWithAccess [deck.delete] | — | 200 {success,projectId,...result} | no |
| POST | `/v1/projects/:projectId/jobs` | 256 | requireUser | in-handler: loadProjectWithAccess, assertGenerationAllowed [job.create] | createJobSchema | 201 job.toJSON() | no |
| GET | `/v1/jobs/:jobId` | 295 | requireUser | in-handler: loadJobWithAccess | — | responseJob | no |
| POST | `/v1/jobs/:jobId/cancel` | 320 | requireUser | in-handler: loadJobWithAccess [job.update] | — | job.toJSON() | no |
| GET | `/v1/jobs/:jobId/event-log` | 354 | requireUser | in-handler: loadJobWithAccess | — | {jobId,projectId,workspaceId,afterSeq} | no |
| GET | `/v1/jobs/:jobId/events` | 379 | requireUser | in-handler: loadJobWithAccess | — | SSE stream | no |

### desktop/adminDesktop — `src/modules/desktop/adminDesktop.routes.ts`

Mounted at: `/api/v1/admin/desktop`, `/v1/admin/desktop` (router(s): adminDesktopRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/admin/desktop/compatibility-policies`<br>`/v1/admin/desktop/compatibility-policies` | 170 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('devices.read') | — | {policies} | no |
| PUT | `/api/v1/admin/desktop/compatibility-policies/:platform/:channel`<br>`/v1/admin/desktop/compatibility-policies/:platform/:channel` | 180 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.compatibility.manage') | policyParamsSchema (params), policySchema | response | no |
| GET | `/api/v1/admin/desktop/releases`<br>`/v1/admin/desktop/releases` | 241 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.read') | — | {releases} | no |
| POST | `/api/v1/admin/desktop/releases`<br>`/v1/admin/desktop/releases` | 255 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.write') | releaseDraftSchema | 201 response | no |
| GET | `/api/v1/admin/desktop/releases/:id`<br>`/v1/admin/desktop/releases/:id` | 283 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.read') | — | release.toJSON() | no |
| PATCH | `/api/v1/admin/desktop/releases/:id`<br>`/v1/admin/desktop/releases/:id` | 294 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.write') | releaseUpdateSchema | response | no |
| POST | `/api/v1/admin/desktop/releases/:id/publish`<br>`/v1/admin/desktop/releases/:id/publish` | 323 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.publish') | z.object({ reason: z.string().trim().min(3).max(1000) }).strict() | runDesktopControlMutation() | no |
| POST | `/api/v1/admin/desktop/releases/:id/pause`<br>`/v1/admin/desktop/releases/:id/pause` | 332 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.publish') | z.object({ reason: z.string().trim().min(3).max(1000) }).strict() | runDesktopControlMutation() | no |
| POST | `/api/v1/admin/desktop/releases/:id/resume`<br>`/v1/admin/desktop/releases/:id/resume` | 341 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.publish') | z.object({ reason: z.string().trim().min(3).max(1000) }).strict() | runDesktopControlMutation() | no |
| POST | `/api/v1/admin/desktop/releases/:id/withdraw`<br>`/v1/admin/desktop/releases/:id/withdraw` | 350 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('desktop.releases.withdraw') | z.object({ reason: z.string().trim().min(3).max(1000) }).strict() | runDesktopControlMutation() | no |
| GET | `/api/v1/admin/desktop/features`<br>`/v1/admin/desktop/features` | 359 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.read') | — | {features,rules} | no |
| POST | `/api/v1/admin/desktop/features`<br>`/v1/admin/desktop/features` | 371 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.manage') | featureFlagSchema | 201 response | no |
| PATCH | `/api/v1/admin/desktop/features/:key`<br>`/v1/admin/desktop/features/:key` | 394 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.manage') | featureFlagSchema.partial().extend({ reason: z.string().trim().min(3).max(1000) }).strict() | response | no |
| POST | `/api/v1/admin/desktop/features/:key/rules`<br>`/v1/admin/desktop/features/:key/rules` | 416 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.manage') | featureRuleSchema | 201 response | no |
| PATCH | `/api/v1/admin/desktop/feature-rules/:id`<br>`/v1/admin/desktop/feature-rules/:id` | 438 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.manage') | featureRulePatchSchema | response | no |
| DELETE | `/api/v1/admin/desktop/feature-rules/:id`<br>`/v1/admin/desktop/feature-rules/:id` | 457 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.manage') | — | 204 | no |
| GET | `/api/v1/admin/desktop/maintenance`<br>`/v1/admin/desktop/maintenance` | 472 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.read') | — | {policies} | no |
| PUT | `/api/v1/admin/desktop/maintenance`<br>`/v1/admin/desktop/maintenance` | 481 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('maintenance.manage') | maintenanceSchema | response | no |
| GET | `/api/v1/admin/desktop/workspaces/:id/access-tier`<br>`/v1/admin/desktop/workspaces/:id/access-tier` | 517 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('workspaces.read') | — | {workspaceId,accessTier} | no |
| PATCH | `/api/v1/admin/desktop/workspaces/:id/access-tier`<br>`/v1/admin/desktop/workspaces/:id/access-tier` | 527 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('workspace.access_tier.manage') | accessTierSchema | response | no |
| POST | `/api/v1/admin/desktop/features/evaluate`<br>`/v1/admin/desktop/features/evaluate` | 546 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('features.read') | featureEvaluationSchema | {workspaceId,features} | no |

### desktop/desktop — `src/modules/desktop/desktop.routes.ts`

Mounted at: `/api/v1/desktop`, `/api/v1/account` (router(s): desktopRouter, accountDeviceRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/desktop/agents/:packageId` | 223 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | getCloudAgentLifecycleForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/reconcile` | 235 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | reconcileCloudAgentForDesktop() | no |
| DELETE | `/api/v1/desktop/agents/:packageId/install` | 247 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | uninstallCloudAgentForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/runtime` | 259 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | getCloudAgentRuntimeForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/overview` | 271 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorOverviewQuerySchema (query) | getCloudAgentOverviewForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/runtime/status` | 281 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | getCloudAgentStatusForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/runtime/readiness` | 290 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | getCloudAgentReadinessForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/runtime/activate` | 300 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | via asyncHandler() | no |
| POST | `/api/v1/desktop/agents/:packageId/runtime/pause` | 300 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | via asyncHandler() | no |
| POST | `/api/v1/desktop/agents/:packageId/runtime/resume` | 300 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | via asyncHandler() | no |
| POST | `/api/v1/desktop/agents/:packageId/runtime/stop` | 315 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | stopCloudAgentForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/channels` | 324 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | listCloudAgentChannelsForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/telegram/begin` | 333 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorTelegramBeginSchema | 201 beginCloudAgentTelegramForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/telegram/confirm` | 343 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorTelegramConfirmSchema | 201 confirmCloudAgentTelegramForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/meta/begin` | 353 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorMetaBeginSchema | 200 beginCloudAgentMetaForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/channels/meta/assets` | 363 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorMetaAssetsQuerySchema (query) | listCloudAgentMetaAssetsForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/meta/confirm` | 373 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorMetaConfirmSchema | 201 confirmCloudAgentMetaForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/:connectionId/test` | 384 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentChannelParamsSchema (params) | mutateCloudAgentChannelForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/:connectionId/refresh` | 384 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentChannelParamsSchema (params) | mutateCloudAgentChannelForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/:connectionId/pause` | 384 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentChannelParamsSchema (params) | mutateCloudAgentChannelForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/channels/:connectionId/resume` | 384 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentChannelParamsSchema (params) | mutateCloudAgentChannelForDesktop() | no |
| DELETE | `/api/v1/desktop/agents/:packageId/channels/:connectionId` | 394 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentChannelParamsSchema (params) | 204 | no |
| PATCH | `/api/v1/desktop/agents/:packageId/channels/:connectionId/settings` | 406 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentChannelParamsSchema (params), salesOperatorChannelSettingsSchema | updateCloudAgentChannelSettingsForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/configuration` | 416 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | getCloudAgentConfigurationForDesktop() | no |
| PUT | `/api/v1/desktop/agents/:packageId/configuration` | 425 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorConfigurationUpdateSchema | updateCloudAgentConfigurationForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/knowledge` | 435 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | listCloudAgentKnowledgeForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge` | 444 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorKnowledgeSourceSchema | 201 registerCloudAgentKnowledgeForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/upload` | 464 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorKnowledgeUploadFieldsSchema | 201 uploadCloudAgentKnowledgeForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/search` | 483 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorKnowledgeSearchSchema | searchCloudAgentKnowledgeForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId` | 498 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | getCloudAgentKnowledgeForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId/approve` | 511 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | setCloudAgentKnowledgeApprovalForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId/unapprove` | 525 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | setCloudAgentKnowledgeApprovalForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId/enable` | 535 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | setCloudAgentKnowledgeEnabledForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId/disable` | 535 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | setCloudAgentKnowledgeEnabledForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId/reprocess` | 545 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | reprocessCloudAgentKnowledgeForDesktop() | no |
| DELETE | `/api/v1/desktop/agents/:packageId/knowledge/:sourceId` | 554 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentKnowledgeParamsSchema (params) | 204 | no |
| PATCH | `/api/v1/desktop/agents/:packageId/company-knowledge/facts/:factId` | 566 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentCompanyKnowledgeFactParamsSchema (params), salesOperatorCompanyKnowledgeFactEditSchema | editCloudAgentCompanyKnowledgeFactForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/company-knowledge/facts/:factId/approve` | 586 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentCompanyKnowledgeFactParamsSchema (params), salesCompanyKnowledgeFactActionSchema | approveCloudAgentCompanyKnowledgeFactForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/conversations` | 601 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorConversationQuerySchema (query) | listCloudAgentConversationsForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/customers` | 611 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorCustomerQuerySchema (query) | listCloudAgentCustomersForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/customers/:customerId` | 621 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentCustomerParamsSchema (params) | getCloudAgentCustomerForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/customers/:customerId/notes` | 630 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentCustomerParamsSchema (params), salesOperatorCustomerNoteSchema | addCloudAgentCustomerNoteForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/activity` | 640 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorActivityQuerySchema (query) | listCloudAgentActivityForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/suggestions` | 650 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorSuggestionQuerySchema (query) | listCloudAgentSuggestionsForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/suggestions/:suggestionId/approve` | 661 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentSuggestionParamsSchema (params) | resolveCloudAgentSuggestionForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/suggestions/:suggestionId/reject` | 661 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentSuggestionParamsSchema (params) | resolveCloudAgentSuggestionForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/suggestions/:suggestionId/edit-and-send` | 671 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentSuggestionParamsSchema (params), salesOperatorSuggestionEditSchema | 202 editCloudAgentSuggestionForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/operator/conversations` | 681 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorOperatorConversationQuerySchema (query) | listCloudAgentOperatorConversationsForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/operator/conversations` | 691 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorOperatorConversationCreateSchema | 201 createCloudAgentOperatorConversationForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/operator/conversations/:conversationId` | 701 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentOperatorConversationParamsSchema (params), salesOperatorMessageQuerySchema (query) | getCloudAgentOperatorConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/operator/invoke` | 711 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorInvokeSchema | invokeCloudAgentOperatorForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/conversations/:conversationId` | 721 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params) | getCloudAgentConversationForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/messages` | 730 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params), salesOperatorMessageQuerySchema (query) | listCloudAgentConversationMessagesForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/messages` | 740 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params), salesOperatorManagerMessageSchema | 202 mutateCloudAgentConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/takeover` | 751 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params) | mutateCloudAgentConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/return-to-agent` | 751 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params) | mutateCloudAgentConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/close` | 751 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params) | mutateCloudAgentConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/reopen` | 751 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params) | mutateCloudAgentConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/block` | 751 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params) | mutateCloudAgentConversationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/conversations/:conversationId/notes` | 761 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentConversationParamsSchema (params), salesOperatorCustomerNoteSchema | mutateCloudAgentConversationForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/leads` | 771 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorLeadQuerySchema (query) | listCloudAgentLeadsForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/leads/:leadId` | 781 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentLeadParamsSchema (params) | getCloudAgentLeadForDesktop() | no |
| PATCH | `/api/v1/desktop/agents/:packageId/leads/:leadId` | 790 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentLeadParamsSchema (params), salesOperatorLeadUpdateSchema | updateCloudAgentLeadForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/follow-ups` | 800 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorFollowUpQuerySchema (query) | listCloudAgentFollowUpsForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/follow-ups` | 810 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorFollowUpCreateSchema | 201 createCloudAgentFollowUpForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/follow-ups/:followUpId/reschedule` | 820 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentFollowUpParamsSchema (params), salesOperatorFollowUpRescheduleSchema | mutateCloudAgentFollowUpForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/follow-ups/:followUpId/complete` | 831 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentFollowUpParamsSchema (params) | mutateCloudAgentFollowUpForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/follow-ups/:followUpId/cancel` | 831 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentFollowUpParamsSchema (params) | mutateCloudAgentFollowUpForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/analytics` | 841 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOperatorAnalyticsQuerySchema (query) | getCloudAgentAnalyticsForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/outcomes/summary` | 851 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOutcomeQuerySchema (query) | getCloudAgentOutcomeSummaryForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/outcomes/recommendations` | 868 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOutcomeRecommendationQuerySchema (query) | listCloudAgentOutcomeRecommendationsForDesktop() | no |
| GET | `/api/v1/desktop/agents/:packageId/outcomes/recommendations/:recommendationId` | 883 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentOutcomeRecommendationParamsSchema (params) | getCloudAgentOutcomeRecommendationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/outcomes/recommendations/:recommendationId/dismiss` | 896 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentOutcomeRecommendationParamsSchema (params) | dismissCloudAgentOutcomeRecommendationForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/outcomes/rebuild` | 909 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), salesOutcomeQuerySchema | 202 rebuildCloudAgentOutcomeIntelligenceForDesktop() | no |
| POST | `/api/v1/desktop/agents/:packageId/install` | 926 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), desktopCloudAgentInstallSchema | 201 result | no |
| POST | `/api/v1/desktop/agents/:packageId/activate` | 949 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), desktopAgentLicenseActivationSchema | result | no |
| POST | `/api/v1/desktop/agents/:packageId/enable` | 971 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | 204 | no |
| POST | `/api/v1/desktop/pairing/start` | 987 | requireDesktopApiVersion (public pairing start) | — | pairingStartSchema | 201 startDesktopPairing() | no |
| POST | `/api/v1/desktop/agents/:packageId/invoke` | 996 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params), desktopAgentRuntimeInvokeSchema | result | no |
| POST | `/api/v1/desktop/agents/:packageId/disable` | 1022 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentRuntimeInvokeParamsSchema (params) | 204 | no |
| GET | `/api/v1/desktop/pairing/status` | 1038 | requireDesktopApiVersion (pairingId+pairingSecret query) | — | pairingStatusQuerySchema (query) | status | no |
| POST | `/api/v1/desktop/pairing/approve` | 1054 | requireDesktopApiVersion + requireAuth + requireBrowserApprovalSession | owner-scoped by userId | pairingDecisionSchema | approveDesktopPairing() | **yes** |
| POST | `/api/v1/desktop/pairing/deny` | 1069 | requireDesktopApiVersion + requireAuth + requireBrowserApprovalSession | owner-scoped by userId | pairingDecisionSchema | denyDesktopPairing() | **yes** |
| POST | `/api/v1/desktop/pairing/exchange` | 1084 | requireDesktopApiVersion (pairing secret in body) | — | pairingExchangeSchema | {...toDesktopTokenResponse,device} | no |
| POST | `/api/v1/desktop/session/refresh` | 1094 | requireDesktopApiVersion (refresh token in body) | — | desktopRefreshSchema | toDesktopTokenResponse() | no |
| POST | `/api/v1/desktop/session/logout` | 1105 | requireDesktopApiVersion (refresh token in body) | — | desktopRefreshSchema | 204 | no |
| GET | `/api/v1/desktop/session` | 1121 | requireDesktopApiVersion + requireAuth + requireDesktopSession | owner-scoped by userId | — | {session,activeWorkspaceId} | no |
| GET | `/api/v1/desktop/bootstrap` | 1154 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | — | buildDesktopBootstrap() | no |
| POST | `/api/v1/desktop/releases/check` | 1165 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopReleaseCheckRequestSchema | evaluateDesktopControl() | no |
| GET | `/api/v1/desktop/workspaces` | 1187 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | — | {workspaces,req.auth!.sessionId)} | no |
| POST | `/api/v1/desktop/workspaces/select` | 1198 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopWorkspaceSelectSchema | selectDesktopWorkspace() | no |
| GET | `/api/v1/desktop/packages` | 1210 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentPackageListQuerySchema (query) | catalog | no |
| POST | `/api/v1/desktop/packages/updates` | 1227 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentPackageUpdateSchema | {updates} | no |
| GET | `/api/v1/desktop/packages/:packageId/:version/download` | 1247 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentPackageDownloadParamsSchema (params) | raw body (send) | no |
| POST | `/api/v1/desktop/packages/:packageId/:version/authorization` | 1273 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopAgentPackageDownloadParamsSchema (params) | result | no |
| GET | `/api/v1/desktop/skill-packs` | 1294 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopSkillPackListQuerySchema (query) | {skillPacks} | no |
| POST | `/api/v1/desktop/skill-packs/updates` | 1316 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopSkillPackUpdateSchema | {updates} | no |
| GET | `/api/v1/desktop/skill-packs/:skillPackId/:version/download` | 1337 | requireDesktopApiVersion + requireAuth + requireDesktopSession | — | desktopSkillPackDownloadParamsSchema (params), desktopSkillPackDownloadQuerySchema (query) | raw body (send) | no |
| GET | `/api/v1/account/devices` | 1368 | requireAuth | — | — | {devices,req.auth!.deviceId)} | **yes** |
| DELETE | `/api/v1/account/devices/:deviceId` | 1377 | requireAuth | owner-scoped by userId | desktopDeviceIdParamsSchema (params) | 204 | **yes** |
| POST | `/api/v1/account/devices/revoke-all` | 1392 | requireAuth | owner-scoped by userId | revokeAllDesktopDevicesSchema | revokeAllAccountDesktopDevices() | no |

### devices/device — `src/modules/devices/device.routes.ts`

Mounted at: `/v1/devices` (router(s): deviceRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| POST | `/v1/devices/pairing-codes` | 52 | requireUser | in-handler: assertWorkspacePermission [device.create] | createCodeSchema | 201 {code,expiresInSeconds,workspaceId} | no |
| POST | `/v1/devices/activate` | 84 | none (pairing code in body); activateLimiter | — | activateSchema | 201 {deviceId,deviceToken,workspaceId,expiresAt} | no |
| GET | `/v1/devices/workspaces/:workspaceId` | 143 | requireUser | requireWorkspacePermission('device.read') | — | devices.map() | no |
| DELETE | `/v1/devices/workspaces/:workspaceId/:deviceId` | 155 | requireUser | requireWorkspacePermission('device.manage') | — | {success} | no |
| POST | `/v1/devices/heartbeat` | 180 | requireDevice | — | — | {ok,serverTime} | no |
| GET | `/v1/devices/license-check` | 193 | requireDevice | — | — | {workspaceId,plan,planVersionId,su} | no |
| GET | `/v1/devices/context` | 215 | requireDevice | — | — | {user,fullName,email,avatarUrl} | no |

### integrations/integrations — `src/modules/integrations/integrations.routes.ts`

Mounted at: `/v1/integrations` (router(s): integrationsRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| POST | `/v1/integrations/telegram/link-code` | 26 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | owner-scoped by userId | — | 201 {code,expiresInSeconds} | no |
| GET | `/v1/integrations/telegram/accounts` | 40 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | owner-scoped by userId | — | accounts.map() | no |
| DELETE | `/v1/integrations/telegram/accounts/:id` | 50 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | owner-scoped by userId | — | 204 | no |
| POST | `/v1/integrations/telegram/webhook` | 78 | none — optional secret header, fail-open if env unset (integrations.routes.ts:82-85) (+requireUser on /v1 via decksRouter **[inferred]**) | — | webhookUpdateSchema | {ok} | no |

### intelligence/adminIntelligence — `src/modules/intelligence/adminIntelligence.routes.ts`

Mounted at: `/api/v1/admin/intelligence`, `/v1/admin/intelligence` (router(s): adminIntelligenceRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/admin/intelligence/dashboard`<br>`/v1/admin/intelligence/dashboard` | 321 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.diagnostics.read') | — | getIntelligenceDashboardSummary() | no |
| GET | `/api/v1/admin/intelligence/releases`<br>`/v1/admin/intelligence/releases` | 329 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.release.read') | — | adminPage() | no |
| POST | `/api/v1/admin/intelligence/releases`<br>`/v1/admin/intelligence/releases` | 348 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.release.create') | createReleaseSchema | 201 {release} | no |
| POST | `/api/v1/admin/intelligence/releases/:id/transition`<br>`/v1/admin/intelligence/releases/:id/transition` | 369 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.release.approve') | transitionReleaseSchema | {release} | no |
| GET | `/api/v1/admin/intelligence/releases/:id/evaluation`<br>`/v1/admin/intelligence/releases/:id/evaluation` | 402 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.diagnostics.read') | evaluationRequestSchema (query) | {evaluation} | no |
| GET | `/api/v1/admin/intelligence/releases/:id/rollback-target`<br>`/v1/admin/intelligence/releases/:id/rollback-target` | 417 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.release.pause') | — | {rollbackTarget} | no |
| GET | `/api/v1/admin/intelligence/rollouts`<br>`/v1/admin/intelligence/rollouts` | 425 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.read') | — | adminPage() | no |
| POST | `/api/v1/admin/intelligence/rollouts`<br>`/v1/admin/intelligence/rollouts` | 442 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.manage') | createRolloutPolicySchema | 201 {rollout} | no |
| PATCH | `/api/v1/admin/intelligence/rollouts/:id`<br>`/v1/admin/intelligence/rollouts/:id` | 464 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.manage') | updateRolloutPolicySchema | {rollout} | no |
| POST | `/api/v1/admin/intelligence/rollouts/:id/pause`<br>`/v1/admin/intelligence/rollouts/:id/pause` | 487 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.manage') | reasonSchema | {ok} | no |
| POST | `/api/v1/admin/intelligence/rollouts/:id/resume`<br>`/v1/admin/intelligence/rollouts/:id/resume` | 508 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.manage') | reasonSchema | {ok} | no |
| GET | `/api/v1/admin/intelligence/workspace-access`<br>`/v1/admin/intelligence/workspace-access` | 528 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.workspace_access.read') | — | adminPage() | no |
| PUT | `/api/v1/admin/intelligence/workspace-access/:workspaceId`<br>`/v1/admin/intelligence/workspace-access/:workspaceId` | 545 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.workspace_access.manage') | workspaceAccessSchema | {access} | no |
| DELETE | `/api/v1/admin/intelligence/workspace-access/:workspaceId`<br>`/v1/admin/intelligence/workspace-access/:workspaceId` | 592 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.workspace_access.manage') | reasonSchema | {access} | no |
| GET | `/api/v1/admin/intelligence/provider-policies`<br>`/v1/admin/intelligence/provider-policies` | 622 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.provider_policy.read') | — | via listModel() | no |
| POST | `/api/v1/admin/intelligence/provider-policies`<br>`/v1/admin/intelligence/provider-policies` | 628 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.provider_policy.manage') | createProviderPolicySchema | via createModel() | no |
| PATCH | `/api/v1/admin/intelligence/provider-policies/:id`<br>`/v1/admin/intelligence/provider-policies/:id` | 635 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.provider_policy.manage') | createProviderPolicySchema.partial().required({ reason: true }) | via updateModel() | no |
| GET | `/api/v1/admin/intelligence/quality-policies`<br>`/v1/admin/intelligence/quality-policies` | 642 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.quality_policy.read') | — | via listModel() | no |
| POST | `/api/v1/admin/intelligence/quality-policies`<br>`/v1/admin/intelligence/quality-policies` | 648 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.quality_policy.manage') | createQualityPolicySchema | via createModel() | no |
| GET | `/api/v1/admin/intelligence/cohorts`<br>`/v1/admin/intelligence/cohorts` | 655 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.read') | — | via listModel() | no |
| POST | `/api/v1/admin/intelligence/cohorts`<br>`/v1/admin/intelligence/cohorts` | 661 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.rollout.manage') | createCohortSchema | via createModel() | no |
| GET | `/api/v1/admin/intelligence/human-evaluations`<br>`/v1/admin/intelligence/human-evaluations` | 668 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.human_review.read') | — | via listModel() | no |
| POST | `/api/v1/admin/intelligence/human-evaluations`<br>`/v1/admin/intelligence/human-evaluations` | 674 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.human_review.submit') | evaluationSchema | via createModel() | no |
| GET | `/api/v1/admin/intelligence/feedback`<br>`/v1/admin/intelligence/feedback` | 681 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.feedback.read') | — | via listModel() | no |
| POST | `/api/v1/admin/intelligence/feedback`<br>`/v1/admin/intelligence/feedback` | 687 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.feedback.manage') | feedbackSchema | via createModel() | no |
| PATCH | `/api/v1/admin/intelligence/feedback/:id`<br>`/v1/admin/intelligence/feedback/:id` | 694 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.feedback.manage') | updateFeedbackSchema | via updateModel() | no |
| GET | `/api/v1/admin/intelligence/incidents`<br>`/v1/admin/intelligence/incidents` | 701 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.incident.read') | — | via listModel() | no |
| POST | `/api/v1/admin/intelligence/incidents`<br>`/v1/admin/intelligence/incidents` | 707 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.incident.manage') | incidentSchema | 201 {incident} | no |
| PATCH | `/api/v1/admin/intelligence/incidents/:id`<br>`/v1/admin/intelligence/incidents/:id` | 728 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.incident.manage') | updateIncidentSchema | {incident} | no |
| POST | `/api/v1/admin/intelligence/diagnostics/eligibility`<br>`/v1/admin/intelligence/diagnostics/eligibility` | 757 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.diagnostics.read') | diagnosticsSchema | {eligibility} | no |
| POST | `/api/v1/admin/intelligence/benchmarks`<br>`/v1/admin/intelligence/benchmarks` | 774 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('intelligence.benchmark.run') |  reasonSchema.extend({ engineReleaseId: objectIdSchema, providerPolicyId: objectIdSchema, qualityGatePolicyId: objectIdSchema, locale: z.string().trim().min(1).max(40), deckCategory: z.string().trim().min(1).max(80), fixtureId: z.string().trim().min(1).max(160), }),  | 202 {benchmark} | no |

### packs/packs — `src/modules/packs/packs.routes.ts`

Mounted at: `/v1` (router(s): packsRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/v1/templates` | 45 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | items.map() | no |
| GET | `/v1/templates/:slug` | 53 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | item.toJSON() | no |
| GET | `/v1/design-templates` | 62 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | listDesignTemplates() | no |
| GET | `/v1/design-templates/diagnostics` | 69 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | listDesignTemplateDiagnostics() | no |
| GET | `/v1/design-templates/:id/thumbnail` | 76 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | raw body (send) | no |
| GET | `/v1/design-templates/:id/preview/:page?` | 87 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | raw body (send) | no |
| GET | `/v1/design-systems` | 102 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | listDesignSystems() | no |
| GET | `/v1/design-systems/:id/preview/:page?` | 109 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | raw body (send) | no |
| GET | `/v1/plugins` | 124 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | items.map() | no |
| GET | `/v1/plugins/:slug` | 132 | none (+requireUser on /v1 via decksRouter **[inferred]**) | — | — | item.toJSON() | no |
| GET | `/v1/workspaces/:workspaceId/installed-packs` | 147 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | requireWorkspacePermission('pack.read') | — | items.map() | no |
| POST | `/v1/workspaces/:workspaceId/installed-packs` | 158 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | requireWorkspacePermission('pack.manage') | installSchema | 201 via asyncHandler() | no |
| DELETE | `/v1/workspaces/:workspaceId/installed-packs/:installedId` | 184 | requireUser (+requireUser on /v1 via decksRouter **[inferred]**) | requireWorkspacePermission('pack.manage') | — | 204 | no |

### reportIntelligence/document/document — `src/modules/reportIntelligence/document/document.routes.ts`

Mounted at: `/api/v1/workspaces`, `/v1/workspaces` (router(s): reportDocumentRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/document-templates`<br>`/v1/workspaces/:workspaceId/report-intelligence/document-templates` | 51 | requireUser | requireWorkspacePermission('report_intelligence.document.read') | workspaceParams (params) | {templates} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/render-operations/metrics`<br>`/v1/workspaces/:workspaceId/report-intelligence/render-operations/metrics` | 56 | requireUser | requireWorkspacePermission('report_intelligence.document.publish') | workspaceParams (params) | {metrics} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/document`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/document` | 61 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | runParams (params), composeBody | via asyncHandler() | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId` | 68 | requireUser | requireWorkspacePermission('report_intelligence.document.read') | documentParams (params), revisionQuery (query) | {document} | no |
| PATCH | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId` | 74 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | documentParams (params), narrativeEditSchema | {document} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/revisions`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/revisions` | 80 | requireUser | requireWorkspacePermission('report_intelligence.document.read') | documentParams (params) | {revisions,documentId} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/revisions/restore`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/revisions/restore` | 85 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | documentParams (params), restoreBody | {document} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/sections/:sectionId/regenerate`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/sections/:sectionId/regenerate` | 91 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | sectionParams (params), regenerateBody | {document} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/review`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/review` | 97 | requireUser | requireWorkspacePermission('report_intelligence.document.review') | documentParams (params), documentReviewSchema | {document} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/qa`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/qa` | 103 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | documentParams (params), revisionQuery (query) | {qa,documentId,revision} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/preview`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/preview` | 108 | requireUser | requireWorkspacePermission('report_intelligence.document.read') | documentParams (params), revisionQuery (query) | raw body (send) | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/workspace`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/workspace` | 113 | requireUser | requireWorkspacePermission('report_intelligence.document.read') | documentParams (params), revisionQuery (query) | raw body (send) | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/render`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/render` | 118 | requireUser | requireWorkspacePermission('report_intelligence.document.export') | documentParams (params), documentRenderSchema | via asyncHandler() | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/export/pdf`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/export/pdf` | 129 | requireUser | requireWorkspacePermission('report_intelligence.document.export') | documentParams (params), documentRenderSchema.pick({ expectedRevision: true, publish: true }) | via asyncHandler() | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/export/docx`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/export/docx` | 129 | requireUser | requireWorkspacePermission('report_intelligence.document.export') | documentParams (params), documentRenderSchema.pick({ expectedRevision: true, publish: true }) | via asyncHandler() | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/export/html`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/export/html` | 129 | requireUser | requireWorkspacePermission('report_intelligence.document.export') | documentParams (params), documentRenderSchema.pick({ expectedRevision: true, publish: true }) | via asyncHandler() | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/renders/:operationId`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/renders/:operationId` | 139 | requireUser | requireWorkspacePermission('report_intelligence.document.read') | renderParams (params) | {operation,documentId,op} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/renders/:operationId/cancel`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/renders/:operationId/cancel` | 144 | requireUser | requireWorkspacePermission('report_intelligence.document.export') | renderParams (params), cancelRenderBody | {operation} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/renders/:operationId/retry`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/renders/:operationId/retry` | 150 | requireUser | requireWorkspacePermission('report_intelligence.document.export') | renderParams (params) | 202 {operation} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/artifacts`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/artifacts` | 156 | requireUser | requireWorkspacePermission('report_intelligence.document.artifact.read') | documentParams (params) | {artifacts,documentId} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/presentation`<br>`/v1/workspaces/:workspaceId/report-intelligence/documents/:documentId/presentation` | 161 | requireUser | requireWorkspacePermission('report_intelligence.document.presentation') | documentParams (params) | {presentationBrief,documentId} | no |

### reportIntelligence/reportIntelligence — `src/modules/reportIntelligence/reportIntelligence.routes.ts`

Mounted at: `/api/v1/workspaces`, `/v1/workspaces` (router(s): reportIntelligenceRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs` | 31 | requireUser | requireWorkspacePermission('report_intelligence.run.create') | workspaceParamsSchema (params), createReportRunBodySchema | via asyncHandler() | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs` | 38 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | workspaceParamsSchema (params), listSchema (query) | {runs} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId` | 44 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {run,req.params.runId)).toJSON} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/cancel`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/cancel` | 49 | requireUser | requireWorkspacePermission('report_intelligence.run.cancel') | runParamsSchema (params) | {run,runId,userId,re} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/retry`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/retry` | 54 | requireUser | requireWorkspacePermission('report_intelligence.run.create') | runParamsSchema (params) | {run,runId,userId,req} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/facts`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/facts` | 60 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {[recordType]} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/metrics`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/metrics` | 60 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {[recordType]} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/findings`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/findings` | 60 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {[recordType]} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/evidence`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/evidence` | 60 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {[recordType]} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/qa`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/qa` | 60 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {[recordType]} | no |
| GET | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/artifacts`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/artifacts` | 60 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params) | {[recordType]} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/review`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/review` | 67 | requireUser | requireWorkspacePermission('report_intelligence.run.review') | runParamsSchema (params), reportReviewRequestSchema | {run} | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/intelligence/question`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/intelligence/question` | 73 | requireUser | requireWorkspacePermission('report_intelligence.run.read') | runParamsSchema (params), questionSchema | result | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/sections/:sectionId/rewrite`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/sections/:sectionId/rewrite` | 79 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | sectionParamsSchema (params), rewriteSchema | result | no |
| POST | `/api/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/sections/:sectionId/translate`<br>`/v1/workspaces/:workspaceId/report-intelligence/runs/:runId/sections/:sectionId/translate` | 86 | requireUser | requireWorkspacePermission('report_intelligence.document.edit') | sectionParamsSchema (params), translateSchema | result | no |

### reportTemplates/reportTemplate — `src/modules/reportTemplates/reportTemplate.routes.ts`

Mounted at: `/api/v1/report-templates` (router(s): reportTemplateRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/report-templates/` | 21 | none | — | reportTemplateListQuerySchema (query) | listReportTemplates() | no |
| GET | `/api/v1/report-templates/:slug` | 31 | none | — | reportTemplateSlugParamsSchema (params), reportTemplateDetailQuerySchema (query) | getReportTemplateBySlug() | no |

### salesOperator/salesOperator — `src/modules/salesOperator/salesOperator.routes.ts`

Mounted at: `/webhooks/sales-operator`, `/oauth/sales-operator/meta`, `/api/v1/workspaces`, `/v1/workspaces` (router(s): salesOperatorWebhookRouter, salesOperatorOAuthBrowserRouter, salesOperatorRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/webhooks/sales-operator/meta/callback` | 236 | none — OAuth `state` param; webhookLimiter | — | — | via asyncHandler() | indirect |
| GET | `/webhooks/sales-operator/meta` | 237 | none — Meta verify-token challenge (verifyMetaChallenge); webhookLimiter | — | — | raw body (send) | no |
| POST | `/webhooks/sales-operator/telegram/:connectionPublicId` | 245 | none — Telegram secret header (adapters/telegram.ts:107); webhookLimiter | — | — | 200 {ok,...result} | no |
| GET | `/oauth/sales-operator/meta/complete` | 314 | none — opaque completionId; webhookLimiter | — | — | via asyncHandler() | indirect |
| GET | `/oauth/sales-operator/meta/error` | 315 | none; webhookLimiter | — | — | via createMetaOAuthErrorPageHandler() | indirect |
| POST | `/webhooks/sales-operator/meta` | 328 | none — Meta `x-hub-signature-256` (adapters/meta.ts:565,1002); webhookLimiter | — | — | 200 {ok,...result} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/catalog`<br>`/v1/workspaces/:workspaceId/sales-operator/catalog` | 356 | requireUser | requireWorkspacePermission('workspace.read') | — | getSalesOperatorCatalogDescriptor() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/install`<br>`/v1/workspaces/:workspaceId/sales-operator/install` | 361 | requireUser | requireWorkspacePermission('sales_operator.install') | installSchema | 201 installSalesOperator() | no |
| DELETE | `/api/v1/workspaces/:workspaceId/sales-operator/install`<br>`/v1/workspaces/:workspaceId/sales-operator/install` | 365 | requireUser | requireWorkspacePermission('sales_operator.install') | — | 204 | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator`<br>`/v1/workspaces/:workspaceId/sales-operator` | 369 | requireUser | requireWorkspacePermission('workspace.read') | — | {installation,onboarding} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/onboarding`<br>`/v1/workspaces/:workspaceId/sales-operator/onboarding` | 373 | requireUser | requireWorkspacePermission('workspace.read') | — | salesOperatorOnboardingContract() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/overview`<br>`/v1/workspaces/:workspaceId/sales-operator/overview` | 374 | requireUser | requireWorkspacePermission('workspace.read') | salesOperatorOverviewQuerySchema (query) | getSalesOperatorOverview() | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/runtime`<br>`/v1/workspaces/:workspaceId/sales-operator/runtime` | 375 | requireUser | requireWorkspacePermission('workspace.read') | — | getSalesAgentStatus() | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/runtime/readiness`<br>`/v1/workspaces/:workspaceId/sales-operator/runtime/readiness` | 376 | requireUser | requireWorkspacePermission('workspace.read') | — | getSalesAgentReadiness() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/runtime/start`<br>`/v1/workspaces/:workspaceId/sales-operator/runtime/start` | 377 | requireUser | requireWorkspacePermission('sales_operator.manage'); in-handler: assertSalesAgentStartAccess | — | startSalesAgent() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/runtime/pause`<br>`/v1/workspaces/:workspaceId/sales-operator/runtime/pause` | 381 | requireUser | requireWorkspacePermission('sales_operator.manage') | — | pauseSalesAgent() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/runtime/resume`<br>`/v1/workspaces/:workspaceId/sales-operator/runtime/resume` | 382 | requireUser | requireWorkspacePermission('sales_operator.manage'); in-handler: assertSalesAgentStartAccess | — | resumeSalesAgent() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/runtime/stop`<br>`/v1/workspaces/:workspaceId/sales-operator/runtime/stop` | 386 | requireUser | requireWorkspacePermission('sales_operator.manage') | — | stopSalesAgent() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/invoke`<br>`/v1/workspaces/:workspaceId/sales-operator/invoke` | 387 | requireUser | requireWorkspacePermission('workspace.read'); in-handler: assertSalesOperatorEntitled, isExplicitSalesOperatorAction [sales_operator.manage] | salesOperatorInvokeSchema | invokeSalesOperator() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/operator/conversations`<br>`/v1/workspaces/:workspaceId/sales-operator/operator/conversations` | 392 | requireUser | requireWorkspacePermission('workspace.read') | salesOperatorOperatorConversationQuerySchema (query) | listSalesOperatorConversations() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/operator/conversations`<br>`/v1/workspaces/:workspaceId/sales-operator/operator/conversations` | 393 | requireUser | requireWorkspacePermission('workspace.read') | salesOperatorOperatorConversationCreateSchema | 201 createSalesOperatorConversation() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/operator/conversations/:conversationId`<br>`/v1/workspaces/:workspaceId/sales-operator/operator/conversations/:conversationId` | 394 | requireUser | requireWorkspacePermission('workspace.read') | salesOperatorMessageQuerySchema (query) | getSalesOperatorConversation() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/telegram/begin`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/telegram/begin` | 396 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | salesOperatorTelegramBeginSchema | 201 beginTelegramConnection() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/telegram/confirm`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/telegram/confirm` | 399 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | salesOperatorTelegramConfirmSchema | 201 confirmTelegramConnection() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/meta/begin`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/meta/begin` | 402 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | salesOperatorMetaBeginSchema | 201 beginMetaAuthorization() | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/channels/instagram/readiness`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/instagram/readiness` | 405 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | — | getInstagramEnvironmentReadiness() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/channels/meta/assets`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/meta/assets` | 409 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | salesOperatorMetaAssetsQuerySchema (query) | {assets,userId,authorizationSessionId} | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/meta/confirm`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/meta/confirm` | 412 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | salesOperatorMetaConfirmSchema | 201 {connections,userId,sessionId} | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/channels`<br>`/v1/workspaces/:workspaceId/sales-operator/channels` | 415 | requireUser | requireWorkspacePermission('workspace.read') | — | {connections,installation.id)} | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/test`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/test` | 419 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | channelParamsSchema (params) | testChannelConnection() | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/refresh`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/refresh` | 420 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | channelParamsSchema (params) | refreshChannelAuthorization() | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/pause`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/pause` | 421 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | channelParamsSchema (params) | setChannelPaused() | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/resume`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/resume` | 422 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | channelParamsSchema (params) | setChannelPaused() | **yes** |
| PATCH | `/api/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/settings`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId/settings` | 423 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | channelParamsSchema (params), salesOperatorChannelSettingsSchema | updateChannelSettings() | **yes** |
| DELETE | `/api/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId`<br>`/v1/workspaces/:workspaceId/sales-operator/channels/:connectionId` | 429 | requireUser | requireWorkspacePermission('sales_operator.channel.manage') | channelParamsSchema (params) | 204 | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/catalog`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/catalog` | 431 | requireUser | requireWorkspacePermission('workspace.read') | — | getInstagramSocialCatalogDescriptor() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/install`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/install` | 435 | requireUser | requireWorkspacePermission('sales_operator.install') | instagramSocialInstallSchema | 201 installInstagramSocialIntelligence() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/status`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/status` | 438 | requireUser | requireWorkspacePermission('workspace.read') | — | inspectInstagramSocialIntelligence() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/enable`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/enable` | 443 | requireUser | requireWorkspacePermission('sales_operator.manage') | — | setInstagramSocialIntelligenceEnabled() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/disable`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/disable` | 443 | requireUser | requireWorkspacePermission('sales_operator.manage') | — | setInstagramSocialIntelligenceEnabled() | no |
| DELETE | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/install`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/install` | 447 | requireUser | requireWorkspacePermission('sales_operator.install') | — | uninstallInstagramSocialIntelligence() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/sync`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/sync` | 450 | requireUser | requireWorkspacePermission('sales_operator.manage') | instagramSocialSyncSchema | 202 requestInstagramSocialSync() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/rebuild`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/rebuild` | 453 | requireUser | requireWorkspacePermission('sales_operator.manage') | — | 202 requestInstagramSocialRebuild() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/summary`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/summary` | 456 | requireUser | requireWorkspacePermission('workspace.read') | — | getInstagramSocialSummary() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/content`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/content` | 457 | requireUser | requireWorkspacePermission('workspace.read') | instagramSocialContentQuerySchema (query) | listInstagramOwnedContent() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/customer-voice`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/customer-voice` | 458 | requireUser | requireWorkspacePermission('workspace.read') | — | listInstagramCustomerVoice() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/audience-language`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/audience-language` | 459 | requireUser | requireWorkspacePermission('workspace.read') | — | listInstagramAudienceLanguage() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/knowledge-candidates`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/knowledge-candidates` | 460 | requireUser | requireWorkspacePermission('workspace.read') | — | listInstagramKnowledgeCandidates() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/shared-content/analyze`<br>`/v1/workspaces/:workspaceId/sales-operator/extensions/instagram-social-intelligence/shared-content/analyze` | 461 | requireUser | requireWorkspacePermission('workspace.read') | instagramSharedContentAnalysisSchema | analyzeSharedInstagramContent() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/configuration`<br>`/v1/workspaces/:workspaceId/sales-operator/configuration` | 463 | requireUser | requireWorkspacePermission('workspace.read') | — | getSalesOperatorConfiguration() | **yes** |
| PUT | `/api/v1/workspaces/:workspaceId/sales-operator/configuration`<br>`/v1/workspaces/:workspaceId/sales-operator/configuration` | 464 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorConfigurationUpdateSchema | updateSalesOperatorConfiguration() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/summary`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/summary` | 469 | requireUser | requireWorkspacePermission('workspace.read') | — | getCompanyKnowledgeSummary() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/core`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/core` | 472 | requireUser | requireWorkspacePermission('workspace.read') | — | getCompanyCoreKnowledge() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/health`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/health` | 475 | requireUser | requireWorkspacePermission('workspace.read') | — | via asyncHandler() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/test`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/test` | 479 | requireUser | requireWorkspacePermission('workspace.read'); in-handler: assertSalesOperatorEntitled | salesOperatorCompanyKnowledgeTestSchema | testSalesAgentCompanyKnowledge() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts` | 488 | requireUser | requireWorkspacePermission('workspace.read') | salesOperatorCompanyKnowledgeFactsQuerySchema (query) | {facts,correlationId} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/conflicts`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/conflicts` | 496 | requireUser | requireWorkspacePermission('workspace.read') | — | {conflicts,correlationId} | no |
| PATCH | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId` | 499 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | companyFactParamsSchema (params), salesOperatorCompanyKnowledgeFactEditSchema | editCompanyKnowledgeFact() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId/approve`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId/approve` | 503 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | companyFactParamsSchema (params), salesCompanyKnowledgeFactActionSchema | mutateCompanyKnowledgeFact() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId/reject`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId/reject` | 503 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | companyFactParamsSchema (params), salesCompanyKnowledgeFactActionSchema | mutateCompanyKnowledgeFact() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId/disable`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/facts/:factId/disable` | 503 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | companyFactParamsSchema (params), salesCompanyKnowledgeFactActionSchema | mutateCompanyKnowledgeFact() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/rebuild`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/rebuild` | 507 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorCompanyKnowledgeRebuildSchema | rebuildCompanyKnowledge() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/ingest/manual`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/ingest/manual` | 510 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorCompanyKnowledgeManualSchema | 201 ingestManualCompanyInformation() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/imports/website`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/imports/website` | 513 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorCompanyKnowledgeWebsiteSchema | 201 importCompanyWebsite() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/company-knowledge/imports/instagram`<br>`/v1/workspaces/:workspaceId/sales-operator/company-knowledge/imports/instagram` | 516 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorCompanyKnowledgeInstagramSchema | 201 importInstagramCompanyKnowledge() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge` | 519 | requireUser | requireWorkspacePermission('workspace.read') | — | {sources,correlationId} | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge` | 522 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorKnowledgeSourceSchema | 201 registerKnowledgeSource() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/upload`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/upload` | 525 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | salesOperatorKnowledgeUploadFieldsSchema | 201 uploadKnowledgeSource() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/search`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/search` | 529 | requireUser | requireWorkspacePermission('workspace.read') | salesOperatorKnowledgeSearchSchema | searchKnowledge() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId` | 532 | requireUser | requireWorkspacePermission('workspace.read') | knowledgeParamsSchema (params) | getKnowledgeSource() | no |
| PUT | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId` | 535 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params), salesOperatorKnowledgeSourceUpdateSchema | updateKnowledgeSource() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/approve`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/approve` | 539 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params) | setKnowledgeApproval() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/unapprove`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/unapprove` | 539 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params) | setKnowledgeApproval() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/enable`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/enable` | 544 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params) | setKnowledgeEnabled() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/disable`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/disable` | 544 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params) | setKnowledgeEnabled() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/reprocess`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId/reprocess` | 548 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params) | reprocessKnowledgeSource() | no |
| DELETE | `/api/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId`<br>`/v1/workspaces/:workspaceId/sales-operator/knowledge/:sourceId` | 551 | requireUser | requireWorkspacePermission('sales_operator.configuration.manage') | knowledgeParamsSchema (params) | 204 | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/activate`<br>`/v1/workspaces/:workspaceId/sales-operator/activate` | 555 | requireUser | requireWorkspacePermission('sales_operator.manage'); in-handler: assertSalesAgentStartAccess | — | activateSalesOperator() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/pause`<br>`/v1/workspaces/:workspaceId/sales-operator/pause` | 559 | requireUser | requireWorkspacePermission('sales_operator.manage') | — | setSalesOperatorPaused() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/resume`<br>`/v1/workspaces/:workspaceId/sales-operator/resume` | 560 | requireUser | requireWorkspacePermission('sales_operator.manage'); in-handler: assertSalesAgentStartAccess | — | setSalesOperatorPaused() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/customers`<br>`/v1/workspaces/:workspaceId/sales-operator/customers` | 565 | requireUser | requireWorkspacePermission('sales_operator.conversation.read') | salesOperatorCustomerQuerySchema (query) | {customers,page} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/customers/:customerId`<br>`/v1/workspaces/:workspaceId/sales-operator/customers/:customerId` | 566 | requireUser | requireWorkspacePermission('sales_operator.conversation.read') | — | getCustomer() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/customers/:customerId/notes`<br>`/v1/workspaces/:workspaceId/sales-operator/customers/:customerId/notes` | 567 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | salesOperatorCustomerNoteSchema | addCustomerNote() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/activity`<br>`/v1/workspaces/:workspaceId/sales-operator/activity` | 568 | requireUser | requireWorkspacePermission('sales_operator.analytics.read') | salesOperatorActivityQuerySchema (query) | {activity,page} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/suggestions`<br>`/v1/workspaces/:workspaceId/sales-operator/suggestions` | 569 | requireUser | requireWorkspacePermission('sales_operator.conversation.read') | salesOperatorSuggestionQuerySchema (query) | {suggestions,conversationId} | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/suggestions/:suggestionId/approve`<br>`/v1/workspaces/:workspaceId/sales-operator/suggestions/:suggestionId/approve` | 570 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | resolveSuggestion() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/suggestions/:suggestionId/reject`<br>`/v1/workspaces/:workspaceId/sales-operator/suggestions/:suggestionId/reject` | 571 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | resolveSuggestion() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/suggestions/:suggestionId/edit-and-send`<br>`/v1/workspaces/:workspaceId/sales-operator/suggestions/:suggestionId/edit-and-send` | 572 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | salesOperatorSuggestionEditSchema | 202 editAndSendSuggestion() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/conversations`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations` | 574 | requireUser | requireWorkspacePermission('sales_operator.conversation.read') | conversationQuerySchema (query) | {conversations,page} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId` | 575 | requireUser | requireWorkspacePermission('sales_operator.conversation.read') | — | getConversationDetail() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/messages`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/messages` | 576 | requireUser | requireWorkspacePermission('sales_operator.conversation.read') | salesOperatorMessageQuerySchema (query) | listConversationMessages() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/messages`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/messages` | 577 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | salesOperatorManagerMessageSchema | 202 sendManagerMessage() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/takeover`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/takeover` | 578 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | takeOverConversation() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/return-to-agent`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/return-to-agent` | 579 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | returnConversationToAgent() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/close`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/close` | 580 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | updateConversationState() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/reopen`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/reopen` | 580 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | updateConversationState() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/block`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/block` | 580 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | — | updateConversationState() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/notes`<br>`/v1/workspaces/:workspaceId/sales-operator/conversations/:conversationId/notes` | 581 | requireUser | requireWorkspacePermission('sales_operator.conversation.reply') | noteSchema | updateConversationState() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/leads`<br>`/v1/workspaces/:workspaceId/sales-operator/leads` | 583 | requireUser | requireWorkspacePermission('sales_operator.lead.read') | leadQuerySchema (query) | {leads,page} | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/leads/:leadId`<br>`/v1/workspaces/:workspaceId/sales-operator/leads/:leadId` | 584 | requireUser | requireWorkspacePermission('sales_operator.lead.read') | — | getLeadDetail() | no |
| PATCH | `/api/v1/workspaces/:workspaceId/sales-operator/leads/:leadId`<br>`/v1/workspaces/:workspaceId/sales-operator/leads/:leadId` | 585 | requireUser | requireWorkspacePermission('sales_operator.lead.manage') | salesOperatorLeadUpdateSchema | updateLead() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/follow-ups`<br>`/v1/workspaces/:workspaceId/sales-operator/follow-ups` | 587 | requireUser | requireWorkspacePermission('sales_operator.lead.read') | salesOperatorFollowUpQuerySchema (query) | listFollowUps() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/follow-ups`<br>`/v1/workspaces/:workspaceId/sales-operator/follow-ups` | 588 | requireUser | requireWorkspacePermission('sales_operator.lead.manage') | salesOperatorFollowUpCreateSchema | 201 scheduleFollowUp() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/follow-ups/:followUpId/reschedule`<br>`/v1/workspaces/:workspaceId/sales-operator/follow-ups/:followUpId/reschedule` | 589 | requireUser | requireWorkspacePermission('sales_operator.lead.manage') | salesOperatorFollowUpRescheduleSchema | mutateFollowUp() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/follow-ups/:followUpId/complete`<br>`/v1/workspaces/:workspaceId/sales-operator/follow-ups/:followUpId/complete` | 590 | requireUser | requireWorkspacePermission('sales_operator.lead.manage') | — | mutateFollowUp() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/follow-ups/:followUpId/cancel`<br>`/v1/workspaces/:workspaceId/sales-operator/follow-ups/:followUpId/cancel` | 590 | requireUser | requireWorkspacePermission('sales_operator.lead.manage') | — | mutateFollowUp() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/analytics`<br>`/v1/workspaces/:workspaceId/sales-operator/analytics` | 592 | requireUser | requireWorkspacePermission('sales_operator.analytics.read') | analyticsQuerySchema (query) | salesAnalytics() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/outcomes/summary`<br>`/v1/workspaces/:workspaceId/sales-operator/outcomes/summary` | 593 | requireUser | requireWorkspacePermission('sales_operator.analytics.read') | salesOutcomeQuerySchema (query) | getSalesOutcomeSummary() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/outcomes/recommendations`<br>`/v1/workspaces/:workspaceId/sales-operator/outcomes/recommendations` | 594 | requireUser | requireWorkspacePermission('sales_operator.analytics.read') | salesOutcomeRecommendationQuerySchema (query) | listSalesOutcomeRecommendations() | no |
| GET | `/api/v1/workspaces/:workspaceId/sales-operator/outcomes/recommendations/:recommendationId`<br>`/v1/workspaces/:workspaceId/sales-operator/outcomes/recommendations/:recommendationId` | 595 | requireUser | requireWorkspacePermission('sales_operator.analytics.read') | salesOutcomeRecommendationParamsSchema (params) | recommendation | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/outcomes/recommendations/:recommendationId/dismiss`<br>`/v1/workspaces/:workspaceId/sales-operator/outcomes/recommendations/:recommendationId/dismiss` | 600 | requireUser | requireWorkspacePermission('sales_operator.manage') | salesOutcomeRecommendationParamsSchema (params), salesOutcomeRecommendationDismissSchema | dismissSalesOutcomeRecommendation() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/outcomes/rebuild`<br>`/v1/workspaces/:workspaceId/sales-operator/outcomes/rebuild` | 603 | requireUser | requireWorkspacePermission('sales_operator.manage') | salesOutcomeQuerySchema | 202 rebuildSalesOutcomeIntelligence() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/outputs/report`<br>`/v1/workspaces/:workspaceId/sales-operator/outputs/report` | 607 | requireUser | requireWorkspacePermission('sales_operator.analytics.export') | analyticsQuerySchema | 201 generateSalesReport() | no |
| POST | `/api/v1/workspaces/:workspaceId/sales-operator/outputs/presentation`<br>`/v1/workspaces/:workspaceId/sales-operator/outputs/presentation` | 608 | requireUser | requireWorkspacePermission('sales_operator.analytics.export') | analyticsQuerySchema | 202 generateSalesPresentation() | no |

### skillPacks/admin — `src/modules/skillPacks/admin.routes.ts`

Mounted at: `/api/v1/admin/skill-packs`, `/v1/admin/skill-packs` (router(s): adminSkillPackRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| POST | `/api/v1/admin/skill-packs/agent-packages/releases`<br>`/v1/admin/skill-packs/agent-packages/releases` | 68 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | agentPackageDraftSchema | 201 release.toJSON() | no |
| POST | `/api/v1/admin/skill-packs/agent-packages/releases/:releaseId/validate`<br>`/v1/admin/skill-packs/agent-packages/releases/:releaseId/validate` | 89 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | releaseIdParamsSchema (params) | validated.toJSON() | no |
| POST | `/api/v1/admin/skill-packs/agent-packages/releases/:releaseId/publish`<br>`/v1/admin/skill-packs/agent-packages/releases/:releaseId/publish` | 109 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.publish') | releaseIdParamsSchema (params) | via asyncHandler() | no |
| POST | `/api/v1/admin/skill-packs/agent-packages/releases/:releaseId/revoke`<br>`/v1/admin/skill-packs/agent-packages/releases/:releaseId/revoke` | 122 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.publish') | releaseIdParamsSchema (params), reasonSchema | via asyncHandler() | no |
| POST | `/api/v1/admin/skill-packs/agent-packages/grants`<br>`/v1/admin/skill-packs/agent-packages/grants` | 136 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | oneCPackageGrantSchema | 204 | no |
| POST | `/api/v1/admin/skill-packs/agent-packages/grants/revoke`<br>`/v1/admin/skill-packs/agent-packages/grants/revoke` | 150 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | oneCPackageGrantSchema | 204 | no |
| GET | `/api/v1/admin/skill-packs/releases`<br>`/v1/admin/skill-packs/releases` | 164 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.read') | — | {releases} | no |
| POST | `/api/v1/admin/skill-packs/releases`<br>`/v1/admin/skill-packs/releases` | 173 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | draftSchema | 201 release.toJSON() | no |
| POST | `/api/v1/admin/skill-packs/releases/:releaseId/validate`<br>`/v1/admin/skill-packs/releases/:releaseId/validate` | 197 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | releaseIdParamsSchema (params) | validated.toJSON() | no |
| POST | `/api/v1/admin/skill-packs/releases/:releaseId/publish`<br>`/v1/admin/skill-packs/releases/:releaseId/publish` | 227 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.publish') | releaseIdParamsSchema (params) | via asyncHandler() | no |
| POST | `/api/v1/admin/skill-packs/releases/:releaseId/revoke`<br>`/v1/admin/skill-packs/releases/:releaseId/revoke` | 240 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.publish') | releaseIdParamsSchema (params), reasonSchema | via asyncHandler() | no |
| POST | `/api/v1/admin/skill-packs/grants`<br>`/v1/admin/skill-packs/grants` | 254 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | grantSchema | 204 | no |
| POST | `/api/v1/admin/skill-packs/grants/revoke`<br>`/v1/admin/skill-packs/grants/revoke` | 274 | requireUser + requireAdmin (+requireUser on /v1 via decksRouter **[inferred]**) | requireAdminPermission('skill_packs.manage') | grantSchema | 204 | no |

### user/user — `src/modules/user/user.routes.ts`

Mounted at: `/v1/user` (router(s): userRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/v1/user/settings` | 43 | requireUser | in-handler: resolveSettingsWorkspaceId [preference.read] | — | buildSettingsResponse() | no |
| PATCH | `/v1/user/settings` | 51 | requireUser | in-handler: resolveSettingsWorkspaceId [preference.update] | settingsPatchSchema (inline) | {success,settings} | no |

### workspaces/workspace — `src/modules/workspaces/workspace.routes.ts`

Mounted at: `/api/v1/workspaces`, `/v1/workspaces` (router(s): workspaceRouter)

| Method | Path (full) | Line | Auth | Permission | Validation | Response | Web |
|---|---|---|---|---|---|---|---|
| GET | `/api/v1/workspaces/`<br>`/v1/workspaces/` | 72 | requireUser | owner-scoped by userId | — | memberships.flatMap() | **yes** |
| GET | `/api/v1/workspaces/current`<br>`/v1/workspaces/current` | 116 | requireUser | owner-scoped by userId | — | {workspace,membership,permissions} | **yes** |
| POST | `/api/v1/workspaces/`<br>`/v1/workspaces/` | 129 | requireUser | owner-scoped by userId | createWorkspaceSchema | 201 workspace.toJSON() | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/select`<br>`/v1/workspaces/:workspaceId/select` | 149 | requireUser | owner-scoped by userId | — | {workspace,membership,permissions} | **yes** |
| GET | `/api/v1/workspaces/:workspaceId`<br>`/v1/workspaces/:workspaceId` | 163 | requireUser | requireWorkspacePermission('workspace.read') | — | {...workspace.toJSON,role,permissions,branding} | no |
| PATCH | `/api/v1/workspaces/:workspaceId`<br>`/v1/workspaces/:workspaceId` | 185 | requireUser | requireWorkspacePermission('workspace.update') | updateWorkspaceSchema | workspace.toJSON() | **yes** |
| GET | `/api/v1/workspaces/:workspaceId/branding`<br>`/v1/workspaces/:workspaceId/branding` | 207 | requireUser | requireWorkspacePermission('branding.read') | — | via asyncHandler() | no |
| PATCH | `/api/v1/workspaces/:workspaceId/branding`<br>`/v1/workspaces/:workspaceId/branding` | 216 | requireUser | requireWorkspacePermission('branding.update') | brandingSchema | branding.toJSON() | no |
| GET | `/api/v1/workspaces/:workspaceId/preferences`<br>`/v1/workspaces/:workspaceId/preferences` | 230 | requireUser | requireWorkspacePermission('preference.read') | — | via asyncHandler() | no |
| PATCH | `/api/v1/workspaces/:workspaceId/preferences`<br>`/v1/workspaces/:workspaceId/preferences` | 239 | requireUser | requireWorkspacePermission('preference.update') | preferencesSchema | preferences.toJSON() | no |
| GET | `/api/v1/workspaces/:workspaceId/members`<br>`/v1/workspaces/:workspaceId/members` | 253 | requireUser | requireWorkspacePermission('member.read') | — | members.map() | **yes** |
| POST | `/api/v1/workspaces/:workspaceId/members`<br>`/v1/workspaces/:workspaceId/members` | 266 | requireUser | requireWorkspacePermission('member.add') | addMemberSchema | via asyncHandler() | no |
| PATCH | `/api/v1/workspaces/:workspaceId/members/:userId`<br>`/v1/workspaces/:workspaceId/members/:userId` | 297 | requireUser | requireWorkspacePermission('member.role.update') | updateRoleSchema | target.toJSON() | no |
| DELETE | `/api/v1/workspaces/:workspaceId/members/:userId`<br>`/v1/workspaces/:workspaceId/members/:userId` | 313 | requireUser | requireWorkspacePermission('member.remove') | — | 204 | no |
