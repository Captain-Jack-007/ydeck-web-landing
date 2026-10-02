# Phase 1 — impact on the web app

Every API response or behaviour that changed in Phase 1 (`CHANGELOG.md`), with before/after examples, so the web redesign can be checked against them. Paths are the ones the web calls through its `/api/v1` proxy unless noted. Values are illustrative.

Nothing was removed and no field was renamed; every new request field is optional. The changes are: fewer rows in two lists, new optional request fields with new 409 responses, a few new response fields, new error codes, and `/v1` status codes.

## 1. `GET /api/v1/account/sessions` — live sessions only

**Before:** every session ever created, with its stored `status`. Sessions past expiry still said `active`; revoked ones were included.

```json
{ "sessions": [
  { "id": "s1", "type": "web", "status": "active",  "current": true,  "expiresAt": "2026-11-01T08:00:00.000Z", "revokedAt": null },
  { "id": "s2", "type": "web", "status": "active",  "current": false, "expiresAt": "2026-08-20T10:00:00.000Z", "revokedAt": null },
  { "id": "s3", "type": "web", "status": "revoked", "current": false, "expiresAt": "2026-10-20T10:00:00.000Z", "revokedAt": "2026-09-21T10:00:00.000Z" }
] }
```

**After:** only sessions that are active, not revoked and not expired — the same rule as `activeSessionCount` in `GET /api/v1/account/security`.

```json
{ "sessions": [
  { "id": "s1", "type": "web", "status": "active", "current": true, "expiresAt": "2026-11-01T08:00:00.000Z", "revokedAt": null }
] }
```

Check in the web:
- The sessions page count equals `activeSessionCount` on the security page.
- `status` is always `"active"` now; don't build UI around `revoked`/`expired` rows in this list.
- Signing in again in the same browser ends the previous session for that browser (`revocationReason: superseded_by_new_login`); other browsers stay signed in.

Related (not called by the web today): `GET /api/v1/auth/sessions` still returns all sessions, but past-expiry ones now report `"status": "expired"` instead of `"active"`.

## 2. `GET /api/v1/account/devices` — active computers unless `?includeRevoked=true`

**Before:** every desktop device row, including revoked ones; one computer re-paired after a revoke appeared several times. The security summary counted only active ones, so the two disagreed (7 vs 0).

```json
{ "devices": [
  { "id": "d1", "name": "Studio Mac", "status": "revoked", "revokedAt": "2026-09-01T10:00:00.000Z", "current": false },
  { "id": "d2", "name": "Studio Mac", "status": "revoked", "revokedAt": "2026-09-10T10:00:00.000Z", "current": false },
  { "id": "d3", "name": "Studio Mac", "status": "active",  "revokedAt": null, "current": true }
] }
```

**After (default):** active desktop computers only, the same rule as `activeDesktopDeviceCount` in `GET /api/v1/account/security`.

```json
{ "devices": [
  { "id": "d3", "name": "Studio Mac", "status": "active", "revokedAt": null, "current": true }
] }
```

**After, with `GET /api/v1/account/devices?includeRevoked=true`:** the full history (the "before" shape).

Also: re-pairing a computer its owner revoked now reactivates the same device id (`d1` comes back as `active`) instead of creating a new row. Devices blocked by an admin stay blocked.

Check in the web:
- Device list length equals `activeDesktopDeviceCount`.
- A "Show revoked" toggle, if wanted, uses `?includeRevoked=true`.
- After revoking, the device disappears from the default list (it no longer stays visible as `revoked`).

## 3. Optional `expectedRevision` and 409 conflicts

These writes accept an optional integer `expectedRevision`. Without it they behave as before except where noted; with a stale value they return `409`. Every 409 carries `details.currentRevision`.

| Request | Before | After |
|---|---|---|
| `POST …/sales-operator/conversations/{id}/takeover` | no body; always succeeded, even if another person held the conversation (last writer won) | body optional `{ "expectedRevision": n }`. Without it: `409 CONVERSATION_ALREADY_TAKEN_OVER` if someone else holds it; a repeat by the holder returns the current hand-off unchanged. With the current revision: deliberate transfer. Stale: `409 CONVERSATION_REVISION_CONFLICT`. |
| `POST …/conversations/{id}/return-to-agent` | no body | body optional `{ "expectedRevision": n }`; stale → `409 CONVERSATION_REVISION_CONFLICT` |
| `POST …/conversations/{id}/close` · `/reopen` · `/block` | no body | body optional `{ "expectedRevision": n }`; stale → `409 CONVERSATION_REVISION_CONFLICT` |
| `PATCH …/leads/{leadId}` | lead fields | add optional `"expectedRevision": n`; stale → `409 LEAD_REVISION_CONFLICT`. Also returns 409 (instead of silently losing an edit) when two edits race without a revision. |
| `PATCH …/channels/{connectionId}/settings` | `{ "automatedRepliesEnabled": true }` | add optional `"expectedRevision": n`; stale → `409 CHANNEL_REVISION_CONFLICT` |
| `PUT …/sales-operator/configuration` | `{ configuration, completedSteps }` | add optional `"expectedRevision": n` (`0` = not saved yet, as `GET /configuration` reports); stale → `409 CONFIGURATION_REVISION_CONFLICT` |

Where the current revision comes from:
- conversation: `conversation.revision` in `GET …/conversations/{id}` (and the conversation returned by close/reopen/block);
- lead: `revision` on the lead;
- channel: `revision` on each item of `GET …/channels` (the web's `SalesChannelConnection` type already has it);
- configuration: `revision` in `GET …/configuration`.

Conversation `revision` now increases on take-over, return, close, reopen and block — not on customer messages.

Example — take-over of a conversation another person holds:

```http
POST /api/v1/workspaces/w1/sales-operator/conversations/c1/takeover
Content-Type: application/json

{}
```

Before: `200` (the other person silently lost the conversation). After: `409`

```json
{ "error": {
  "code": "CONVERSATION_ALREADY_TAKEN_OVER",
  "message": "Another team member has already taken over this conversation.",
  "details": { "retryable": false, "remediation": "Reload the conversation; to take it over anyway, retry with its current revision.", "correlationId": "…", "currentRevision": 2 },
  "requestId": "…",
  "retryable": false
} }
```

Example — channel setting saved from a stale page:

```http
PATCH /api/v1/workspaces/w1/sales-operator/channels/ch1/settings
Content-Type: application/json

{ "automatedRepliesEnabled": true, "expectedRevision": 6 }
```

After: `409 CHANNEL_REVISION_CONFLICT` with `"currentRevision": 7`. Without `expectedRevision` the request behaves exactly as before.

Check in the web:
- Send the last-read `revision` with each write above.
- On 409: reload the resource and show "Someone else changed this — reloaded". For take-over, offer "Take over anyway" that retries with `details.currentRevision`.
- The channel settings toggle is the only one of these the current web calls; it keeps working unchanged without `expectedRevision`.

## 4. `/v1` status codes (`api.ydeck.app/v1/…`, not the web's `/api/v1`)

| Request (no login) | Before | After |
|---|---|---|
| `GET /v1/templates`, `/v1/templates/{slug}` | 401 `AUTH_REQUIRED` | 200 / 404 |
| `GET /v1/design-templates…` (incl. thumbnails, previews), `/v1/design-systems…` | 401 | 200 / 404 |
| `GET /v1/plugins`, `/v1/plugins/{slug}` | 401 | 200 / 404 (shared catalogue only — see 6) |
| `GET /v1/billing/plans` | 401 | 200 |
| any unknown `/v1/...` path | 401 | 404 `NOT_FOUND` |
| `GET /v1/projects`, `/v1/decks`, `/v1/jobs/{id}`, `/v1/workspaces/{id}/projects` | 401 | 401 (unchanged) |
| `POST /v1/integrations/telegram/webhook` | 401 (route unreachable) | 401 unless the request carries the configured `X-Telegram-Bot-Api-Secret-Token` |

The web uses `/api/v1`, which was never affected; this matters only if the redesign loads catalogue images or plans from `/v1`.

## 5. Other response changes

| Where | Change |
|---|---|
| Lead objects (`GET …/leads/{id}`, `lead` in `GET …/conversations/{id}`, `PATCH …/leads/{id}` response) | new `statusSetByUserId` (string \| null) and `statusSetAt` (ISO \| null): who set the stage and when. The agent never changes a stage a person set. |
| Messages (`GET …/conversations/{id}/messages`, `messages` in conversation detail) | new `safeErrorCode` values: `DELIVERY_OUTCOME_UNKNOWN` on outbound messages whose delivery could not be confirmed after a crash (status `failed`, never resent automatically); `AGENT_PROCESSING_ABANDONED` on inbound messages the agent gave up on. Suggested copy for the first: "Delivery could not be confirmed — check the chat before resending." |
| Telegram connections | a newly connected Telegram channel reports `automatedRepliesEnabled: false` (was `true`). |
| Conversation objects | `revision` now increases on take-over / return / close / reopen / block (it never changed before). |

## 6. Not a web response, listed for completeness

- `GET /v1/plugins` no longer lists other workspaces' agent-created skills.
- The Sales Operator agent's skill tool sees only the workspace's own skills.
