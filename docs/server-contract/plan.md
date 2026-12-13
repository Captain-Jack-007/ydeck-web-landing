# Build plan — web console API

Sizes: **S** ≈ ≤1 day, **M** ≈ 2–4 days, **L** ≈ 1–2 weeks (one engineer, including tests). Order follows the brief; phase 1 is expanded because the audit found product-promise and data-correctness bugs that the console would surface immediately.

Every item: permission check, workspace scoping, validation, error envelope, pagination where listed, audit event, unit + integration tests (tenant-isolation and permission cases), `docs/api-audit/CHANGELOG.md` entry. Contract: `proposal/openapi.yaml`. Branch `api/web-console`, one commit per item, reversible migrations.

## Phase 0 — Deployment hygiene (outside this repo's code, blocks everything)

| # | Item | Size | Notes |
|---|---|---|---|
| 0.1 | Production runs a `dist/` built 2026-08-14 while the checkout is newer | S | Observed on the droplet during the Meta setup (build older than `2b85c08`). Add a deploy script that builds, validates config (`node --import tsx -e "require('./src/config/env')"`) and restarts. |
| 0.2 | Schedule `npm run process:account` (exports, due deletions) | S | Not run by the server (`server-map.md` workers). |
| 0.3 | Provision Redis (decided 2026-10-02: live updates use Redis pub/sub + Socket.IO Redis adapter) | S | Also the natural store for rate limits and flag-cache invalidation (`security-findings.md` M-3). |

## Phase 1 — Security and data-correctness fixes

**Status (2026-10-02):** approved subset done on branch `api/web-console` — 1.1, 1.2, 1.3, 1.4, 1.7, 1.9 (Telegram default only), 1.10, plus revision enforcement (2.3, pulled forward). Not started: 1.5, 1.6, 1.8, 1.11, 1.12. See `CHANGELOG.md`.

| # | Item | Size | Depends on | Evidence |
|---|---|---|---|---|
| 1.1 | Scope agent `manage_skills` to the workspace | S | — | `security-findings.md` H-4 |
| 1.2 | Fix `/v1` mount leak (`decksRouter.use(requireUser)` applies to all later `/v1` routers) | S | — | `decks.routes.ts:67`, `app.ts:132-141` |
| 1.3 | Sessions: effective status, default-active list, TTL/cleanup, revoke previous browser session on login | M | — | H-1 |
| 1.4 | Devices: one source of truth for counts, `installationGroupId`, re-pair reactivation, bulk revoke | M | — | H-2 |
| 1.5 | Account/workspace deletion purges Sales data; uninstall clears tokens | M | 3.x retention decisions | H-3 |
| 1.6 | Viewer-level access to Operator LLM / customer voice → new permissions | S | — | M-2 |
| 1.7 | Lead stage no longer overwritten by inbound messages | S | — | `runtime.service.ts:897` |
| 1.8 | Agent-detected handoff acted on (create `SalesHandoff`, `waitingSince`, no automated reply for asks-for-person/complaint) | M | product decision Q3 | `sales-agent-flow.md` §6 |
| 1.9 | Telegram connections default `automatedRepliesEnabled: false`; `update_auto_reply` tool honours the entitlement | S | — | `channel.service.ts:117`, `sales-agent-flow.md` §4 |
| 1.10 | Reclaim stuck `processing`/`sending` messages after crash | S | — | `runtime.service.ts:530`, `:1193` |
| 1.11 | Telegram per-chat `message_id` dedup collision; constant-time secret compare | S | — | `sales-agent-flow.md` Telegram, L-3 |
| 1.12 | Separate encryption key with key id (M-1) | M | ops: new secret | M-1 |

## Phase 2 — Conversations, messages, take over / hand back / send, realtime

| # | Item | Size | Depends on |
|---|---|---|---|
| 2.1 | Conversation fields: first response, waiting since, escalation, reply window; backfill from existing messages (local first) | M | 1.8 |
| 2.2 | `q` search, `assignee`, console `state` filters (+ index) | S | 2.1 |
| 2.3 | `expectedRevision` on take-over / hand back / assign; 409 conflicts | S | — |
| 2.4 | Send rule: only the taker or `sales_operator.manage`; required `idempotencyKey` | S | 2.3 |
| 2.5 | `POST /assign`, per-user `POST /read` + read markers | S | — |
| 2.6 | Meta `messaging_seen` → read status | S | — |
| 2.7 | Live updates over Socket.IO with the Redis adapter + Redis pub/sub (decision 2026-10-02; supersedes the Mongo-only SSE design in `proposal/realtime.md`, whose event types, payloads, permission filtering and emission points still apply). Keep a short replay log for reconnect-with-cursor. | L | 0.3 |
| 2.0 | Refactor `processInboundSalesMessage` (`runtime.service.ts:569-1081`): split pure decision from writes; make read helpers side-effect free (`companyKnowledge.service.ts:390-395`, `socialIntelligence.service.ts:572-576`); parse config instead of casting (`rt:632-636`) | M | — |
| 2.8 | Agent trail: `SalesAgentDecision` + `GET /conversations/{id}/trail` | M | 1.8, 2.0 |

## Phase 3 — Agent configuration, approved answers, rules, "Try the agent"

| # | Item | Size | Depends on |
|---|---|---|---|
| 3.1 | Typed `handoffRules[]` + `voice` (tone, languages, business hours, timezone) in configuration, **read by the runtime** | M | 1.8 |
| 3.2 | Approved answers = knowledge sources of type `faq`/`qa`; add `updatedBy`, count | S | Q5 |
| 3.3 | `POST /agent/preview` dry-run pipeline (no-send adapter, no persistence) with tests proving no send | M | 2.0, 3.1 |
| 3.4 | Bot disclosure message per Meta policy (where required) | S | Q9 |

## Phase 4 — Leads

| # | Item | Size | Depends on |
|---|---|---|---|
| 4.1 | Lead `value`, `interest`, `city`; console stage mapping | S | Q4 |
| 4.2 | `q` search, lead notes, CSV export | M | 4.1 |

## Phase 5 — Activity log

| # | Item | Size | Depends on |
|---|---|---|---|
| 5.1 | Workspace-wide `GET /workspaces/{ws}/activity` with `actorType`; audit gaps (failed deliveries, dead letters, agent handoffs, plan/device/member) | M | 1.8 |

## Phase 6 — Notifications

| # | Item | Size | Depends on |
|---|---|---|---|
| 6.1 | Preferences model + `GET/PUT /account/notification-preferences` | S | — |
| 6.2 | Email on handoff requested (Resend, en/ru/uz templates), working-hours aware, delivery log, rate-limited | M | 1.8, 6.1 |

## Phase 7 — Members

| # | Item | Size | Depends on |
|---|---|---|---|
| 7.1 | Invitations (create, list, resend, cancel, accept) with email + token; keep `POST /members` for back-compat | M | — |
| 7.2 | Enforce `team_members` limit on invite/accept | S | Q7 |
| 7.3 | `GET /workspaces/{ws}/permissions` (role matrix + caller) | S | — |

## Phase 8 — Overview metrics

| # | Item | Size | Depends on |
|---|---|---|---|
| 8.1 | Overview: resolution split, median first response, waiting count/oldest, new attention types, `connectionId` | M | 2.1 |
| 8.2 | `GET /metrics/daily` | M | 2.1 |
| 8.3 | `GET /workspaces/{ws}/setup-state` | S | 1.4 |
| 8.4 | Sales plan limits in catalogue + enforcement on channel confirm | S | Q6 |

## Critical path

`2.0 → 1.8 → 2.1 → (2.8, 8.1, 8.2)`, `2.0 → 3.3` and `0.3 → 2.7`. 1.8 is easier after 2.0 but can land first as a narrow change; note take-over currently expires open handoffs (`operations.service.ts:228`), which would erase the agent's escalation reason — 1.8 must change that too. Phase 1 items other than 1.5/1.8/1.12 are independent and can ship first as small PRs.

Rough total: Phase 1 ≈ 3 weeks, Phase 2 ≈ 3 weeks, Phases 3–8 ≈ 5–6 weeks **[estimate]**.
