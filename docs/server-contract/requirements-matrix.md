# Requirements matrix — web console vs. server

Status key: **Exposed** = exists and has an HTTP route · **Not exposed** = exists internally, no route · **Partial** = route exists but is missing fields/behaviour · **Missing** = not implemented.
"Route exists" means the server has it; the web app does not call any Sales route except channels, overview, runtime and configuration (`docs/web-console/data-and-functions.md`).

Abbreviations: `so.routes` = `src/modules/salesOperator/salesOperator.routes.ts`, `rt` = `src/modules/salesOperator/runtime.service.ts`, `ops` = `src/modules/salesOperator/operations.service.ts`, `eng` = `src/modules/salesOperator/salesEngine.service.ts`, `snap` = `src/modules/salesOperator/operationalSnapshot.service.ts`, `schemas` = `src/modules/salesOperator/api.schemas.ts`. Detail and shapes: `existing-unexposed.md`, `sales-agent-flow.md`, `cross-cutting.md`, `security-findings.md`.

## Home (`#home`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Counts for a date range: conversations | Exposed | `GET /overview?period|from&to&timezone` → `periodSummary.conversationsCreated` (`schemas:273-283`, `eng:30-121`) | Web must render it (today discarded). |
| Resolved by agent vs handed to team | Missing | No "resolved" state or attribution. Handoffs only exist for manager take-over (`ops:224-263`); agent-detected handoff is only logged (`rt:878`, `rt:941`). | Define "resolved by agent" (closed with no human message / handoff); persist agent handoffs (see Conversations); add counts. |
| Leads qualified | Exposed | `periodSummary.leadsCreatedAndCurrentlyQualifiedOrBeyond`, `operational.leads.qualified` | — |
| Median first-response time | Missing | No first-response timestamp per conversation; only `lastAgentMessageAt` (`src/models/SalesOperator.ts:243-263`). | Store `firstCustomerMessageAt`/`firstResponseAt` (+ responder type) on conversation; aggregate. |
| Customers currently waiting / oldest wait | Partial | `operational.conversations.waitingForManager` count only (`snap:138-142`). No wait start time. | Add `waitingSince` to conversation (set on handoff/needs-person); expose count + oldest. |
| Daily series (resolved by agent / handed to team) | Missing | Overview returns totals only. `GET /analytics` exists (`so.routes:592`) — **[inferred]** not a per-day series of these two measures. | New `GET /sales-operator/metrics/daily`. |
| Attention: channel error | Partial | `operational.channels[].safeErrorCode/lastErrorAt` (`snap:153-163`), but items have no channel `id`. | Add `connectionId`; add `CHANNEL_ERROR` attention item. |
| Attention: authorization expiring ≤7 days | Partial | `authorizationExpiresAt` on channel list (`channel.service.ts:1312-1360`); no attention item. Instagram long-lived tokens last 60 days and need refresh (`meta-platform-rules.md` §7). | `AUTHORIZATION_EXPIRING` attention item; scheduled token refresh. |
| Attention: channel paused | Partial | Channel `status` available; not an attention item. | Add item type. |
| Attention: customers waiting for a person | Partial | `HANDOFF_REQUESTED` items exist but only for manager take-overs (`snap:301-315`). | Feed from agent-detected handoffs too. |
| Attention: stale / duplicate devices | Missing | Devices not in Sales snapshot; device duplication root cause in `security-findings.md` H-2. | Account-level attention endpoint or include in new `/home` summary. |
| Setup state (email verified, password set, channels, devices, member count) | Partial | Pieces exist across `/me`, `/account/security`, `/channels`, `/account/devices`, `/members`. No single call. | Optional `GET /workspaces/{id}/setup-state` aggregator (S). |

## Conversations (`#conversations`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| List with filters: state, channel, assignee | Exposed | `GET /conversations` (`so.routes:574`), filters `status, provider, connectionId, managerId, humanTakeover, needsAttention, unread, pendingSuggestion, from, to` (`schemas:168-186`) | Map console states → server filters (see open questions). "Taken over by me" = `humanTakeover=true&managerId=<me>`. |
| Search by customer name / handle | Missing | No `q`/search param (`schemas:168-186`). | Add `q` (prefix match on profile `displayName` + identity username). Needs index. |
| Cursor pagination | Exposed | `{items, page:{hasMore,nextCursor}}` (`src/modules/salesOperator/pagination.ts:26-37`) | Web expects `Page<T>` with `hasNextPage` — align client to cursor shape. |
| Unread counts | Exposed | `unreadCount` on conversation; `unread` filter (`ops:78`) | Per-user read state is **Missing** (count is per conversation, reset by any reader, `ops:165`). |
| Detail: customer name, handle, avatar | Partial | `SalesCustomerProfile.displayName`, identity; avatar not fetched for Instagram **[inferred]** (`sales-agent-flow.md` §2.3). | Fetch IG profile (name, username, profile_pic) on first contact if permitted. |
| Detail: city / language | Partial | `detectedLanguage`, `preferredLanguage`; no city. | City only if customer states it — store as lead field, never inferred. |
| Detail: state, assignee, timestamps | Exposed | `status`, `assignedManagerId`, `lastMessageAt`, `lastCustomerMessageAt`, `closedAt` (`src/models/SalesOperator.ts:243-263`) | — |
| Detail: escalation reason | Not exposed / Missing | `shouldHandoff`/`handoffReason` computed (`src/modules/salesOperator/intelligence.ts:237-246`) but only logged. `SalesHandoff.reasonCode` exists but only `manager_takeover`. | Persist agent handoff as `SalesHandoff` with reason code; expose. |
| Detail: reply-window deadline | Missing | Derived at send time from `lastCustomerMessageAt` (`rt:1227-1231`); not returned. | Return `replyWindow: {closesAt, humanAgentClosesAt?}` computed server-side. |
| Messages: direction, author type, text, attachments, timestamps | Exposed | `GET /conversations/:id/messages` (`so.routes:576`); `SalesMessage` actor/direction/kind/attachments (`src/models/SalesOperator.ts:265-306`) | — |
| Messages: delivery status | Partial | `queued/sending/sent/failed/restricted`; `delivered`/`read` never set — Meta receipts ignored (`src/modules/salesOperator/adapters/meta.ts:594-596`). | Handle `messaging_seen` (subscribed) for read; delivered optional. |
| Agent trail (intent, sources, decision, why) | Partial | Stored: `detectedIntent`, `knowledgeEvidence{sourceIds,chunkIds,confidence,policyFlags}`, `outcomeContext` (`rt:984-1011`). Not stored: decision type, handoff reason, model, why. | New `SalesAgentDecision` record per inbound message (see `proposal/agent.md`). |
| Take over | Exposed | `POST /conversations/:id/takeover` (`so.routes:578`, `ops:224-263`) | Add concurrency control (see rules). |
| Hand back | Exposed | `POST /conversations/:id/return-to-agent` (`so.routes:579`) | — |
| Send as member | Exposed | `POST /conversations/:id/messages` with optional `idempotencyKey` (`schemas:293-296`) | Make idempotency key required for the web; enforce taker rule. |
| Approve / edit / discard draft | Exposed | `/suggestions/:id/approve|reject|edit-and-send` (`so.routes:570-572`) | — |
| Assign to a member | Missing | Assignee only set by take-over (`ops:245`); no assign endpoint. | `POST /conversations/:id/assign {userId|null, expectedRevision}`. |
| Mark read | Partial | Reading detail zeroes `unreadCount` (`ops:165`) — side effect of GET, shared by all users. | Explicit `POST /conversations/:id/read`; per-user read cursor. |
| Close / reopen | Exposed | `POST /conversations/:id/close|reopen|block` (`so.routes:580`) | — |
| Rule: only the person who took over (or admins) can send | Missing | `sendManagerMessage` checks `sales_operator.conversation.reply` only (`so.routes:577`). | Enforce in `ops` send path. |
| Rule: sending blocked outside window with clear error | Exposed | `WINDOW_CLOSED` up front (`ops:206-208`) and at send time (`rt:1254-1256`). No `HUMAN_AGENT` tag (`meta-platform-rules.md` §2). | Optionally add human-agent 7-day path once Meta feature approved. |
| Rule: concurrent take-over handled | Missing | `revision` exists but is never checked against client input (`routes.md` conventions). Take-over expires previous handoffs unconditionally (`ops:228`). | `expectedRevision` on take-over/assign/send; 409 `CONVERSATION_REVISION_CONFLICT`. |

## Leads (`#leads`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| List with stage | Partial | `GET /leads` (`so.routes:583`). Server has 11 statuses (`contracts.ts:126-139`); console has 5 (new, qualified, negotiating, won, lost). | Map stages (open question); fix status regression (below). |
| Fit score with reasons | Exposed | `SalesLead.score`, `scoreExplanations[]` (`rt:884-906`) | Scoring is keyword regex (`intelligence.ts:570-584`) — label honestly. |
| Interest, city, value + currency | Partial | `fields` free map (regex extracts language, phone, budget, urgency, `intelligence.ts:559-568`). No value/currency/city fields. | Typed `value {amount, currency}`, `interest`, `city` on lead. |
| Owner | Exposed | `assignedManagerId` (`schemas:285-291`) | — |
| Source conversation | Exposed | Lead unique per `conversationId` (`src/models/SalesOperator.ts:310`) | — |
| Filters, pagination | Exposed | `status, managerId, intent, provider, from, to, sort, cursor` (`schemas:193-205`) | — |
| Search | Missing | No `q`. | Add `q`. |
| CSV export | Missing | No export route; `outputs/report` is analytics, not leads (`so.routes:607`). | `GET /leads/export.csv` (permission `sales_operator.analytics.export`). |
| Update stage, owner, value, notes | Partial | `PATCH /leads/:id` status/owner/priority/nextAction/fields (`schemas:285-291`). No notes on lead (notes exist on conversation/customer). | Add `value`; notes via customer/conversation or lead notes. |
| **Bug: manager-set stage overwritten** | — | Every inbound text `$set`s status to `qualifying`/`qualified` (`rt:897`). | Only advance from `new/engaged/qualifying`; never regress manager-set stages. |

## Channels (`#channels`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Last inbound message, connected date, auth expiry, health, paused, automated replies | Exposed | `safeConnection` (`channel.service.ts:1312-1360`) | — |
| Handoff enabled (per channel) | Missing | No per-channel handoff flag; handoff config is workspace-level in configuration **[inferred]**. | Decide scope (open question). |
| Channel limit from plan | Missing | No channel limits in any plan; Sales Operator enabled only in `internal_beta` plan (`cross-cutting.md` plans section). | Add `sales_operator.channels` limit to plan catalogue + enforce on confirm. |
| Telegram connect | Exposed, unused | `POST /channels/telegram/begin|confirm` (`so.routes:396-401`) | Note: Telegram connections default `automatedRepliesEnabled: true` (`channel.service.ts:117`) — conflicts with "off by default". |

## Agent setup (`#setup`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Approved answers CRUD, search, count | Exposed | `/knowledge` list/create/upload/search/get/put/reprocess/delete (`so.routes:519-554`); Company Knowledge facts (`so.routes:469-518`) | Map "approved answer" = knowledge source of type `faq`/`qa` (open question); add `updatedBy`. |
| Handoff rules list with on/off + parameters | Partial | Configuration has handoff settings (`configuration.service.ts`), but runtime ignores most config fields (`sales-agent-flow.md`, agent report). Only `highValueLeadThreshold` and `minimumConfidence` are read. | Typed `handoffRules[]` in configuration, enforced in decision step. |
| Voice: tone, reply languages, business hours + time zone | Partial | Fields exist in configuration (tone, etc.) but are **not read by runtime** (`sales-agent-flow.md` §3). No business hours. | Wire into prompt; add `businessHours`, `timezone`. |
| Default for automated replies | Exposed | Installation + connection flags default `false` (`src/models/SalesOperator.ts:63,161`) | Fix Telegram default. |
| Try the agent (sandbox, never sends) | Partial | `POST /company-knowledge/test` (`so.routes:479`) and knowledge test socket exist; they test retrieval, not the full decision. | `POST /agent/preview` running decision pipeline with a no-send adapter. |

## Activity log (`#activity`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Workspace-wide feed: actor type, actor, action, target, details, time | Partial | `GET /sales-operator/activity` (`so.routes:568`) reads `AuditLog` filtered to `sales_(operator|agent).*` (`eng:127-153`). Actor type not explicit (agent events have no user). | Workspace-wide `GET /workspaces/{id}/activity` over all audit actions with `actorType`. |
| Filter by actor type, cursor pagination | Partial | Cursor + `actorUserId` filter exist (`schemas:244-256`); no `actorType`. | Add filter. |
| Covers escalations, take-overs, replies, settings, channel, plan, device, member changes | Partial | Sales events audited (`sales-agent-flow.md` §9). Not audited: failed deliveries, dead letters, agent handoff signal. Member events: `recordMemberEvent` (`workspace.routes.ts:291`). | Audit the gaps; unify into one feed. |

## Live updates

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Push new conversation/message/draft/handoff/state/channel/lead events | Missing | Socket.IO `/realtime` exists for deck jobs and operator streaming (`src/modules/realtime/socket.ts`), bearer at handshake only; no Sales inbox events; no pub/sub (single instance only) (`cross-cutting.md` realtime). | See `proposal/realtime.md`. |

## Notifications

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Notify when customer needs a person (email now) | Missing | Email via Resend for auth/security only; no Sales notifications (`cross-cutting.md` notifications). | Notification service + templates (en/ru/uz). |
| Preferences endpoint, working hours | Missing | No preference model. | `GET/PUT /account/notification-preferences`. |

## Members (`#members`)

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Invite by email with role | Missing | `POST /members` adds an existing user **by userId**, immediately active, no consent (`workspace.routes.ts:266-296`). `invited` status exists but unused (`src/models/enums.ts:16`). | Invitation model + email + accept flow. |
| Resend / cancel invite, accept | Missing | — | As above. |
| Change role, remove | Exposed | `PATCH/DELETE /members/:userId` (`workspace.routes.ts:297-330`) | — |
| Enforce plan member limits | Missing | `team_members` limit never enforced (`security-findings.md` low). | Enforce on invite/accept. |
| Role → permission map readable by web | Missing | 4 fixed roles × 49 permissions, static in code (`cross-cutting.md` permissions). | `GET /workspaces/{id}/permissions` (role matrix + caller's effective permissions). |

## Devices and Security

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Stable grouping key | Partial | `installationIdHash` exists but is client-generated and changes on re-pair after revoke (`security-findings.md` H-2). | Return `installationGroupId`; allow re-pair of same installation after explicit user approval. |
| Bulk revoke older pairings | Missing | Single revoke only. | `POST /account/devices/revoke {deviceIds[] | olderThanInGroup}`. |
| One source of truth for "Desktop computers" | Missing | Summary counts `clientType:'desktop', status:'active', revokedAt:null` (`account.profile.service.ts:80-85`); list unfiltered. | Shared query helper; list default `status=active`. |
| Sessions: browser, OS, location, last seen | Partial | Session has user agent/IP **[inferred]**; no parsing or geo. | Parse UA server-side; coarse geo optional (privacy). |
| Stale-session cleanup | Missing | No TTL/cleanup; expired sessions listed as active (`security-findings.md` H-1). | TTL index on `expiresAt` + list filter. |

## Account and Billing

| Requirement | Status | Evidence | What's needed |
|---|---|---|---|
| Deletion with grace period + cancel | Exposed | `/account` delete + `/account/deletion/cancel` (web calls both). Processing needs external schedule (`npm run process:account`, `server-map.md` workers). | Schedule the job in production; delete Sales data (H-3). |
| Data export request | Exposed **[inferred]** | Account exports processed by `process:account` (`server-map.md`). | Confirm route + schedule. |
| Plan contents for Sales Agent | Partial | Only boolean `sales_operator` entitlement; enabled only in `internal_beta` (`cross-cutting.md`). No limits. | Product decision on Free/paid limits; add limits to catalogue. |
