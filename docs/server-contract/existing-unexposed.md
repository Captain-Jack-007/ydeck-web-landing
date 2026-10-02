# Sales Operator: existing endpoints the web already calls but ignores, and server capabilities the web cannot reach

This is a read-only audit. All shapes come from the source code. The example values below are fabricated placeholders.

The base path for every route in this document is `/api/v1/workspaces/{workspaceId}/sales-operator`, which is mounted at `src/app.ts:121`. The same router is also mounted at `/v1/workspaces` (`src/app.ts:138`). All routes in this router require `requireUser` (`salesOperator.routes.ts:354`).

The web console currently calls these three GET endpoints in `reloadSalesOperatorDependents()`, but it discards their responses (`docs/web-console/gaps.md`, "Backend with no UI").

All three endpoints return `SALES_OPERATOR_NOT_INSTALLED` when the workspace has no installation (`installation.service.ts:415-419`, `salesAgent.service.ts:378-389`).

## a) Existing endpoints

### GET /overview

- **Route:** `salesOperator.routes.ts:374`.
- **Permission:** `workspace.read`.
- **Query validation:** `salesOperatorOverviewQuerySchema` (`api.schemas.ts:273-283`). It accepts:
  - `period`: `today | yesterday | last_7_days | last_30_days`. The default is `today`.
  - `from` and `to`: ISO dates. They must be sent together, and `from` must be earlier than `to`. When both are present they override `period`, and `period.key` becomes `custom`.
  - `timezone`: an IANA timezone name. The default is `UTC`.
- **Handler:** `getSalesOperatorOverview` (`salesEngine.service.ts:30-121`).
- **Response:** the handler builds the response object directly and does not pass it through `safeSalesOperatorResponse`.

| Field | Type | Source |
|---|---|---|
| `package.packageId` | `"ydeck.sales-operator"` | `salesEngine.service.ts:54`, `hubPackage.contracts.ts:30` |
| `package.displayName` | `"Sales Operator"` | :55 |
| `package.objectType` | `"agent"` | :56 |
| `runtime` | **RuntimeStatus**, the same object as `GET /runtime` (see below) | :58 |
| `operational.asOf` | ISO string | `operationalSnapshot.service.ts:136` |
| `operational.scope` | `"workspace_current"` | :137 |
| `operational.conversations.{total, active, waitingForManager}` | number | :138-142 |
| `operational.conversations.byStatus` | `Record<'active'\|'waiting_for_customer'\|'waiting_for_manager'\|'qualified'\|'converted'\|'closed'\|'spam'\|'blocked', number>` | :143, `contracts.ts:141-150` |
| `operational.customers.total` | number | :144 |
| `operational.leads.{total, new, qualified}` | number. `qualified` counts leads in `qualified`, `handed_off`, `appointment_booked`, `negotiation` or `converted`. | :145-149 |
| `operational.leads.qualifiedSemantics` | `"qualified_or_beyond"` | :149 |
| `operational.leads.byStatus` | `Record<LeadStatus, number>`, with 11 keys: `new`, `engaged`, `qualifying`, `qualified`, `handed_off`, `appointment_booked`, `negotiation`, `converted`, `lost`, `spam`, `blocked` | :150, `contracts.ts:126-139` |
| `operational.attention` | **Attention** (see below) | :152 |
| `operational.channels[]` | `{provider: string, displayName: string\|null, username: string\|null, status: string, automatedRepliesEnabled: boolean, lastInboundEventAt, lastHealthyAt, lastErrorAt: ISO\|null, safeErrorCode: string\|null}`. This item has no `id`. | :153-163 |
| `period` | `{key: 'today'\|'yesterday'\|'last_7_days'\|'last_30_days'\|'custom', timezone: string, from: ISO, to: ISO}` | `salesEngine.service.ts:60` |
| `periodSummary.{conversationsCreated, inboundMessages, outboundMessages, customersCreated, leadsCreated, leadsCreatedAndCurrentlyQualifiedOrBeyond, leadsCreatedAndCurrentlyConverted, leadsCreatedAndCurrentlyLost}` | number | :61-70 |
| `today.period` | `{from: ISO, to: ISO, timezone: string}` | :72 |
| `today.metricSemantics` | Object of fixed string literals with keys `conversations`, `newLeads`, `qualifiedLeads`, `newCustomers`, `inboundMessages`, `outboundMessages`, `wonLeads`, `lostLeads` | :73-82 |
| `today.{conversations, newConversations, inboundMessages, outboundMessages, newCustomers, newLeads, qualifiedLeads, createdLeads, qualifiedLeadsCreatedInPeriod, wonLeads, lostLeads, pendingApprovals, pendingSuggestions, overdueFollowUps, humanHandoffs, needsAttention}` | number. The `today` object is a legacy duplicate of the period data. `pendingSuggestions` always equals `pendingApprovals`. | :83-98 |
| `channels` | Same value as `runtime.channels` | :100 |
| `pipeline` | Same value as `operational.leads.byStatus` | :101 |
| `needsAttention.{total, overlappingFindingCount}` | number | :103-106 |
| `needsAttention.totalSemantics` | `"unique_attention_subjects"` | :104 |
| `needsAttention.categoryCountsMayOverlap` | `true` | :105 |
| `needsAttention.counts.{pendingApprovals, activeHandoffs, failedMessages, overdueFollowUps}` | number | :107-112 |
| `needsAttention.items[]` | **AttentionItem[]**, at most 25 | :113 |
| `recentActivity[]` | `{id: string, action: string, targetType: string\|null, targetId: string\|null, actorUserId: string\|null, at: ISO, meta: object}`. At most 20 items, read from `AuditLog`. Secret-like keys are removed from `meta`. | :115, :142-150, :579-594 |
| `insights.recommendations[]` | At most 3 items of **Recommendation** with `effect: null` | :116-119, `outcomeIntelligence.contracts.ts:291-298` |
| `insights.totalActiveRecommendations` | number | same |

#### Attention object

Defined in `operationalSnapshot.service.ts:60-70` and `:201-223`.

| Field | Type |
|---|---|
| `total` | number. Counts unique conversations and follow-ups that need attention. |
| `totalSemantics` | `"unique_attention_subjects"` |
| `categoryCountsMayOverlap` | `true` |
| `overlappingFindingCount` | number |
| `pendingApprovals` | number |
| `activeHandoffs` | number |
| `failedMessages` | number |
| `overdueFollowUps` | number |
| `items` | AttentionItem[] |

#### AttentionItem

Defined in `operationalSnapshot.service.ts:30-39`.

| Field | Type |
|---|---|
| `type` | `'PENDING_APPROVAL' \| 'HANDOFF_REQUESTED' \| 'FAILED_REPLY' \| 'OVERDUE_FOLLOWUP'` |
| `relatedTypes` | array of the same values |
| `severity` | `'warning' \| 'critical'` |
| `entityType` | `'conversation' \| 'follow_up'` |
| `entityId` | string |
| `createdAt` | ISO string |
| `explanation` | string |
| `recommendedAction` | string |

#### Recommendation

Defined in `outcomeIntelligence.contracts.ts:190-209`.

| Field | Type |
|---|---|
| `id` | string |
| `category` | `knowledge_gap \| response_quality \| handoff_pattern \| sales_process \| social_content` |
| `subjectKey` | string |
| `title` | string |
| `summary` | string |
| `status` | `active \| dismissed \| resolved \| expired` |
| `severity` | `info \| opportunity \| needs_attention` |
| `confidence` | `limited \| moderate \| strong` |
| `evidenceWindow` | `{from: ISO, to: ISO} \| null` |
| `evidence` | array of `{type: 'window', from, to}` or `{type: string, count: number}` |
| `sampleSize` | integer |
| `lastComputedAt` | ISO string |
| `executesChanges` | `false` |
| `action` | `{type: review_company_knowledge\|review_outcome_evidence\|review_conversations\|review_sales_workspace\|review_social_intelligence, label: string, target: {kind, topic: string\|null, recommendationId: string}, requiresMutation: false} \| null` |
| `effect` | always `null` in the overview |

#### Example response

All values are fabricated. The `byStatus` maps are shown in full once and abbreviated with `"…"` where they repeat.

```json
{
  "package": { "packageId": "ydeck.sales-operator", "displayName": "Sales Operator", "objectType": "agent" },
  "runtime": { "…": "same shape as GET /runtime example below" },
  "operational": {
    "asOf": "2026-01-15T09:30:00.000Z",
    "scope": "workspace_current",
    "conversations": {
      "total": 12, "active": 9, "waitingForManager": 1,
      "byStatus": { "active": 9, "waiting_for_customer": 0, "waiting_for_manager": 1, "qualified": 0, "converted": 1, "closed": 1, "spam": 0, "blocked": 0 }
    },
    "customers": { "total": 11 },
    "leads": {
      "total": 10, "new": 0, "qualified": 3, "qualifiedSemantics": "qualified_or_beyond",
      "byStatus": { "new": 0, "engaged": 0, "qualifying": 7, "qualified": 2, "handed_off": 0, "appointment_booked": 0, "negotiation": 0, "converted": 1, "lost": 0, "spam": 0, "blocked": 0 }
    },
    "attention": {
      "total": 2, "totalSemantics": "unique_attention_subjects", "categoryCountsMayOverlap": true, "overlappingFindingCount": 0,
      "pendingApprovals": 1, "activeHandoffs": 0, "failedMessages": 1, "overdueFollowUps": 0,
      "items": [
        { "type": "FAILED_REPLY", "relatedTypes": ["FAILED_REPLY"], "severity": "critical", "entityType": "conversation", "entityId": "000000000000000000000c01", "createdAt": "2026-01-15T08:00:00.000Z", "explanation": "An outbound reply failed (INSTAGRAM_DELIVERY_RESTRICTED).", "recommendedAction": "Review channel health and retry when permitted." },
        { "type": "PENDING_APPROVAL", "relatedTypes": ["PENDING_APPROVAL"], "severity": "warning", "entityType": "conversation", "entityId": "000000000000000000000c02", "createdAt": "2026-01-15T08:10:00.000Z", "explanation": "A suggested reply is waiting for human approval.", "recommendedAction": "Review and approve or reject the suggestion." }
      ]
    },
    "channels": [
      { "provider": "instagram", "displayName": "Example Shop", "username": "example_shop", "status": "active", "automatedRepliesEnabled": true, "lastInboundEventAt": "2026-01-15T08:59:00.000Z", "lastHealthyAt": "2026-01-15T09:00:00.000Z", "lastErrorAt": null, "safeErrorCode": null }
    ]
  },
  "period": { "key": "today", "timezone": "Asia/Tashkent", "from": "2026-01-14T19:00:00.000Z", "to": "2026-01-15T09:30:00.000Z" },
  "periodSummary": { "conversationsCreated": 3, "inboundMessages": 14, "outboundMessages": 11, "customersCreated": 3, "leadsCreated": 3, "leadsCreatedAndCurrentlyQualifiedOrBeyond": 1, "leadsCreatedAndCurrentlyConverted": 0, "leadsCreatedAndCurrentlyLost": 0 },
  "today": {
    "period": { "from": "2026-01-14T19:00:00.000Z", "to": "2026-01-15T09:30:00.000Z", "timezone": "Asia/Tashkent" },
    "metricSemantics": { "conversations": "workspace_current", "newLeads": "current_new_stage", "qualifiedLeads": "current_qualified_or_beyond", "newCustomers": "created_in_period", "inboundMessages": "created_in_period", "outboundMessages": "created_in_period", "wonLeads": "created_in_period_and_currently_converted", "lostLeads": "created_in_period_and_currently_lost" },
    "conversations": 12, "newConversations": 3, "inboundMessages": 14, "outboundMessages": 11, "newCustomers": 3,
    "newLeads": 0, "qualifiedLeads": 3, "createdLeads": 3, "qualifiedLeadsCreatedInPeriod": 1, "wonLeads": 0, "lostLeads": 0,
    "pendingApprovals": 1, "pendingSuggestions": 1, "overdueFollowUps": 0, "humanHandoffs": 0, "needsAttention": 2
  },
  "channels": [ { "…": "same as runtime.channels" } ],
  "pipeline": { "new": 0, "qualifying": 7, "qualified": 2, "converted": 1, "…": 0 },
  "needsAttention": {
    "total": 2, "totalSemantics": "unique_attention_subjects", "categoryCountsMayOverlap": true, "overlappingFindingCount": 0,
    "counts": { "pendingApprovals": 1, "activeHandoffs": 0, "failedMessages": 1, "overdueFollowUps": 0 },
    "items": [ { "…": "same as operational.attention.items" } ]
  },
  "recentActivity": [
    { "id": "000000000000000000000a01", "action": "sales_operator.automated_message.sent", "targetType": "sales_message", "targetId": "000000000000000000000m01", "actorUserId": null, "at": "2026-01-15T09:01:00.000Z", "meta": { "correlationId": "000000000000000000000m01", "provider": "instagram", "conversationId": "000000000000000000000c01" } }
  ],
  "insights": {
    "recommendations": [
      { "id": "000000000000000000000r01", "category": "knowledge_gap", "subjectKey": "intent:pricing", "title": "Pricing questions lack approved knowledge", "summary": "Placeholder summary.", "status": "active", "severity": "needs_attention", "confidence": "limited", "evidenceWindow": { "from": "2026-01-01T00:00:00.000Z", "to": "2026-01-15T00:00:00.000Z" }, "evidence": [ { "type": "missing_knowledge_responses", "count": 4 } ], "sampleSize": 4, "lastComputedAt": "2026-01-15T06:00:00.000Z", "executesChanges": false, "action": { "type": "review_company_knowledge", "label": "Review Company Knowledge", "target": { "kind": "company_knowledge", "topic": "pricing", "recommendationId": "000000000000000000000r01" }, "requiresMutation": false }, "effect": null }
    ],
    "totalActiveRecommendations": 1
  }
}
```

### GET /runtime

- **Route:** `salesOperator.routes.ts:375`
- **Permission:** `workspace.read`
- **Handler:** `getSalesAgentStatus` (`salesAgent.service.ts:281-338`)
- **Related route:** `GET /runtime/readiness` (`:376`, `salesAgent.service.ts:22-62`). The web does not call it either. It returns `{ready: boolean, issues[], blocking[], warnings: [], checks: {packageEnabled: boolean, configuration: boolean, activeChannels: number, approvedKnowledge: number}}`. Each issue has the shape `{code: 'PACKAGE_DISABLED'|'CONFIGURATION_REQUIRED'|'CHANNEL_REQUIRED'|'KNOWLEDGE_REQUIRED', blocking: true, message: string}`.

| Field | Type | Source / notes |
|---|---|---|
| `worker.workerId` | `"sales.operator.v1"` | :299, `hubPackage.contracts.ts:31` |
| `worker.displayName` | `"Sales Agent"` | :300 |
| `worker.runtimeKind` | `"cloud"` | :301 |
| `status` | `'stopped'\|'starting'\|'running'\|'paused'\|'degraded'\|'stopping'\|'error'` | :303. Any other installation status is mapped to `stopped` (:366-369). |
| `startedAt` | ISO\|null | :304, from `activatedAt` |
| `stoppedAt` | ISO\|null | :305 |
| `pausedAt` | ISO\|null | :306 |
| `stateChangedAt` | ISO\|null | :307 |
| `lastActivityAt` | ISO\|null | :308, from `installation.lastRuntimeEventAt` |
| `health` | `'healthy'\|'degraded'\|'needs_attention'` | :292-296. Any attention item or any unhealthy channel makes this `needs_attention`. |
| `safeErrorCode` | string\|null | :310 |
| `autoReplyEnabled` | boolean | :311. True when the installation is running and at least one channel is active with replies on. |
| `autoReplyConfigured` | boolean | :312. True when at least one active channel has `automatedRepliesEnabled`. |
| `connectedChannels` | number | :313. Counts channels whose status is not `disconnected`. |
| `pendingApprovals` | number | :314 |
| `needsAttention` | number | :315. Equals `attention.total`. |
| `attention.totalSemantics` | `"unique_attention_subjects"` | :317 |
| `attention.categoryCountsMayOverlap` | `true` | :318 |
| `attention.overlappingFindingCount` | number | :319 |
| `attention.activeHandoffs` | number | :320 |
| `attention.failedMessages` | number | :321 |
| `attention.overdueFollowUps` | number | :322 |
| `attention.unhealthyChannels` | number | :323 |
| `channels[]` | object array | :325-336. Each item: `{id: string, provider: 'telegram'\|'instagram'\|'facebook', accountName: string, username: string\|null, status: ChannelConnectionStatus, automatedRepliesEnabled: boolean, lastInboundEventAt, lastHealthyAt, lastErrorAt: ISO\|null, safeErrorCode: string\|null}` |

`ChannelConnectionStatus` takes one of these values (`contracts.ts:111-123`): `not_connected`, `connecting`, `account_selection_required`, `permission_validation_required`, `active`, `paused`, `degraded`, `authorization_expired`, `permission_missing`, `webhook_error`, `disconnected`.

The response contains no attention items, only counts. Items are available from `/overview`.

Example response (fabricated values):

```json
{
  "worker": { "workerId": "sales.operator.v1", "displayName": "Sales Agent", "runtimeKind": "cloud" },
  "status": "running",
  "startedAt": "2026-01-10T10:00:00.000Z",
  "stoppedAt": null,
  "pausedAt": null,
  "stateChangedAt": "2026-01-10T10:00:00.000Z",
  "lastActivityAt": "2026-01-15T09:01:00.000Z",
  "health": "needs_attention",
  "safeErrorCode": null,
  "autoReplyEnabled": true,
  "autoReplyConfigured": true,
  "connectedChannels": 1,
  "pendingApprovals": 1,
  "needsAttention": 2,
  "attention": { "totalSemantics": "unique_attention_subjects", "categoryCountsMayOverlap": true, "overlappingFindingCount": 0, "activeHandoffs": 0, "failedMessages": 1, "overdueFollowUps": 0, "unhealthyChannels": 0 },
  "channels": [
    { "id": "000000000000000000000ch1", "provider": "instagram", "accountName": "Example Shop", "username": "example_shop", "status": "active", "automatedRepliesEnabled": true, "lastInboundEventAt": "2026-01-15T08:59:00.000Z", "lastHealthyAt": "2026-01-15T09:00:00.000Z", "lastErrorAt": null, "safeErrorCode": null }
  ]
}
```

### GET /configuration

- **Route:** `salesOperator.routes.ts:463`
- **Permission:** `workspace.read`
- **Handler:** `getSalesOperatorConfiguration` (`configuration.service.ts:80-84`)
- **Write path:** `PUT /configuration` (`salesOperator.routes.ts:464-468`) requires `sales_operator.configuration.manage`. Its body is `{configuration, completedSteps}`. Enabling `followUps.enabled` also requires the entitlement `agents.sales_operator.follow_up_enabled`. The PUT response is `{configuration, completedSteps, revision}`, without `launchedAt` (`configuration.service.ts:108`).

Top-level response fields:

| Field | Type | Notes |
|---|---|---|
| `configuration` | SalesOperatorConfiguration | Shape below. When no record exists yet, the handler returns a server default (`configuration.service.ts:37-78`). |
| `completedSteps` | string[] | `[]` when no record exists |
| `launchedAt` | ISO\|null | |
| `revision` | number | `0` means no configuration record exists yet |

`SalesOperatorConfiguration` is a strict schema (`contracts.ts:278-321`). Fields inside `configuration`:

| Field | Type | Read by agent runtime? |
|---|---|---|
| `businessProfile.companyName` | string (1–200) | Yes, indirectly: it feeds Company Core Knowledge (`configuration.service.ts:106-107`) |
| `businessProfile.industry`, `.description`, `.workingHours`, `.contactDetails`, `.serviceArea` | string | Same as above |
| `businessProfile.branches` | string[] | Same as above |
| `businessProfile.languages` | `('uz'\|'ru'\|'en')[]` (1–3) | Same as above |
| `businessProfile.website?` | url | Same as above |
| `qualificationFields[]` | `{key: snake_case string, label: {uz?, ru?, en?}, type: 'text'\|'phone'\|'number'\|'currency'\|'date'\|'boolean'\|'select', enabled: boolean, required: boolean, allowedValues: string[], question: {uz?, ru?, en?}}` (1–50 items) | **No** |
| `behavior.tone` | string | **No** |
| `behavior.disclosure`, `.greeting`, `.outOfHoursResponse` | `{uz, ru, en}` | **No** |
| `behavior.maximumQuestionsBeforeHandoff` | int 1–20 | **No** |
| `behavior.responseDelaySeconds` | int 0–300 | **No** |
| `behavior.restrictedTopics`, `.prohibitedPromises`, `.stopPhrases` | string[] | **No** |
| `behavior.discountPolicy` | string | **No** |
| `behavior.minimumConfidence` | number 0–1 | **Yes** (`runtime.service.ts:804`) |
| `handoff.destinationTeam` | string | **No** |
| `handoff.managerIds` | string[] | **No** |
| `handoff.highValueLeadThreshold` | int 0–100 | **Yes** (`runtime.service.ts:897`) |
| `handoff.complaintEscalation` | boolean | **No** |
| `handoff.returnRequiresExplicitAction` | `true` | **No** |
| `followUps.enabled` | boolean | **Yes** (`runtime.service.ts:1057`) |
| `followUps.steps[]` | FollowUpStep (`contracts.ts:252-276`), max 20 items | **Yes** (only the first step is scheduled) |

`FollowUpStep` has these fields: `{id, trigger: 'lead_created'|'customer_inactive'|'manager_requested', delayMinutes: 5..43200, allowedProviders: Provider[], template: {uz, ru, en}, allowedWindow: {start: 'HH:MM', end: 'HH:MM'}, timezone, maximumAttempts: 1..10, stopConditions: enum[], approvalMode: 'automatic'|'manager_approval', templateVersion: int}`.

Example response (fabricated, abbreviated to one qualification field):

```json
{
  "configuration": {
    "businessProfile": { "companyName": "Example Shop", "industry": "Retail", "description": "Placeholder description.", "branches": ["Branch A"], "workingHours": "09:00-18:00", "contactDetails": "+000 00 000 00 00", "languages": ["uz", "ru"], "serviceArea": "City A" },
    "qualificationFields": [
      { "key": "phone_number", "label": { "uz": "Telefon raqami", "ru": "Номер телефона", "en": "Phone number" }, "type": "phone", "enabled": true, "required": true, "allowedValues": [], "question": { "uz": "Telefon raqami", "ru": "Номер телефона", "en": "Phone number" } }
    ],
    "behavior": {
      "tone": "Professional, concise, helpful, and transparent.",
      "disclosure": { "uz": "…", "ru": "…", "en": "I am the company’s AI sales assistant. I can answer questions or connect you with a manager." },
      "greeting": { "uz": "…", "ru": "…", "en": "Hello! How can I help?" },
      "maximumQuestionsBeforeHandoff": 5,
      "responseDelaySeconds": 0,
      "outOfHoursResponse": { "uz": "…", "ru": "…", "en": "Your message is received. A manager will reply during working hours." },
      "restrictedTopics": ["medical diagnosis"],
      "prohibitedPromises": ["unapproved discount"],
      "discountPolicy": "Only explicitly approved discounts may be quoted.",
      "stopPhrases": ["stop", "unsubscribe"],
      "minimumConfidence": 0.7
    },
    "handoff": { "destinationTeam": "Sales", "managerIds": [], "highValueLeadThreshold": 75, "complaintEscalation": true, "returnRequiresExplicitAction": true },
    "followUps": { "enabled": false, "steps": [] }
  },
  "completedSteps": ["business_profile", "channels"],
  "launchedAt": "2026-01-10T10:00:00.000Z",
  "revision": 4
}
```

## b) Sales Operator capabilities the web cannot reach today

### How the web's current calls were determined

The list of calls the web makes comes from `docs/web-console/data-and-functions.md`, section "Sales Operator". The web calls:

- the channels list
- Meta channel begin, assets and confirm
- channel test, refresh, pause, resume, settings and delete
- `overview`, `runtime` and `configuration`. These three responses are discarded.

### How to read the tables

- **Route, not called:** a web-reachable route exists, but the web never calls it.
- **Internal-only:** there is no HTTP route. The capability is reachable only through the worker, a script, the Operator-chat tools (`src/modules/agents/tools/salesOperator.tools.ts`, through `POST /invoke`) or desktop-session routes.
- Every route below is in `salesOperator.routes.ts`. Its path is relative to `/api/v1/workspaces/{workspaceId}/sales-operator`.
- `conv.read` means `sales_operator.conversation.read`, and `conv.reply` means `sales_operator.conversation.reply`.

### Conversations and messages: route exists, not called

| Path | Permission | Handler | Line |
|---|---|---|---|
| `GET /conversations` (filters and cursor page) | conv.read | `listConversationsPage` | :574 |
| `GET /conversations/:id` (detail with messages, identity, profile, lead, handoff, follow-ups, pending suggestion, channel account; resets `unreadCount`) | conv.read | `getConversationDetail`, `operations.service.ts:152-179` | :575 |
| `GET /conversations/:id/messages` | conv.read | `listConversationMessages` | :576 |
| `POST /conversations/:id/messages` (manager reply; enforces the 24-hour window) | conv.reply | `sendManagerMessage` | :577 |
| `POST /conversations/:id/takeover` and `/return-to-agent` | conv.reply | | :578-579 |
| `POST /conversations/:id/close`, `/reopen`, `/block` and `/notes` | conv.reply | | :580-581 |

### Contacts and customers: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /customers` | conv.read | :565 |
| `GET /customers/:customerId` | conv.read | :566 |
| `POST /customers/:customerId/notes` | conv.reply | :567 |

### Drafts and suggestions: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /suggestions` | conv.read | :569 |
| `POST /suggestions/:id/approve` | conv.reply | :570 |
| `POST /suggestions/:id/reject` | conv.reply | :571 |
| `POST /suggestions/:id/edit-and-send` | conv.reply | :572 |

### Leads and follow-ups: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /leads` | `sales_operator.lead.read` | :583 |
| `GET /leads/:leadId` | `sales_operator.lead.read` | :584 |
| `PATCH /leads/:leadId` | `sales_operator.lead.manage` | :585 |
| `GET /follow-ups` | `lead.read` | :587 |
| `POST /follow-ups` | `lead.manage` | :588 |
| `POST /follow-ups/:id/reschedule` | `lead.manage` | :589 |
| `POST /follow-ups/:id/complete` and `/cancel` | `lead.manage` | :590 |

### Outcomes and analytics: route exists, not called

| Path | Permission | Notes | Line |
|---|---|---|---|
| `GET /analytics` | `sales_operator.analytics.read` | Also requires entitlement `analytics_enabled` | :592 |
| `GET /outcomes/summary` | `analytics.read` | | :593 |
| `GET /outcomes/recommendations` | `analytics.read` | | :594 |
| `GET /outcomes/recommendations/:id` | `analytics.read` | | :595 |
| `POST /outcomes/recommendations/:id/dismiss` | `sales_operator.manage` | | :600 |
| `POST /outcomes/rebuild` | `sales_operator.manage` | | :603 |
| `POST /outputs/report` | `sales_operator.analytics.export` | Entitlement-gated | :607 |
| `POST /outputs/presentation` | `sales_operator.analytics.export` | Entitlement-gated | :608 |

### Audit events and activity: route exists, not called

| Path | Permission | Notes | Line |
|---|---|---|---|
| `GET /activity` | `sales_operator.analytics.read` | Cursor-paged `AuditLog`, filterable by action, customer, lead, conversation, connection, actor and date | :568 |

### Knowledge and approved answers: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /knowledge` | `workspace.read` | :519 |
| `POST /knowledge` | `sales_operator.configuration.manage` | :522 |
| `POST /knowledge/upload` (multipart PDF, DOCX or TXT) | `configuration.manage` | :525 |
| `POST /knowledge/search` | `workspace.read` | :529 |
| `GET /knowledge/:sourceId` | `workspace.read` | :532 |
| `PUT /knowledge/:sourceId` | `configuration.manage` | :535 |
| `POST /knowledge/:sourceId/approve` and `/unapprove` | `configuration.manage` | :538-542 |
| `POST /knowledge/:sourceId/enable` and `/disable` | `configuration.manage` | :543-547 |
| `POST /knowledge/:sourceId/reprocess` | `configuration.manage` | :548 |
| `DELETE /knowledge/:sourceId` | `configuration.manage` | :551 |

The web's top-navigation "Knowledge" item is inert.

### Company Knowledge: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /company-knowledge/summary` | `workspace.read` | :469 |
| `GET /company-knowledge/core` | `workspace.read` | :472 |
| `GET /company-knowledge/health` | `workspace.read` | :475 |
| `POST /company-knowledge/test` (read-only test chat) | `workspace.read` | :479 |
| `GET /company-knowledge/facts` | `workspace.read` | :488 |
| `GET /company-knowledge/conflicts` | `workspace.read` | :496 |
| `PATCH /company-knowledge/facts/:id` | `configuration.manage` | :499 |
| `POST /company-knowledge/facts/:id/approve`, `/reject` and `/disable` | `configuration.manage` | :502-506 |
| `POST /company-knowledge/rebuild` | `configuration.manage` | :507 |
| `POST /company-knowledge/ingest/manual` | `configuration.manage` | :510 |
| `POST /company-knowledge/imports/website` | `configuration.manage` | :513 |
| `POST /company-knowledge/imports/instagram` | `configuration.manage` | :516 |

### Operator chat: route exists, not called

| Path | Permission | Notes | Line |
|---|---|---|---|
| `POST /invoke` | `workspace.read` | Mutations also need `sales_operator.manage` | :387-391 |
| `GET /operator/conversations` and `POST /operator/conversations` | `workspace.read` | | :392-393 |
| `GET /operator/conversations/:id` | `workspace.read` | | :394 |

Operator chat is persisted in `SalesOperatorConversation` and `SalesOperatorMessage` (`models/SalesOperator.ts:543-561`). It exposes 27 read tools and 17 mutation tools (`salesOperator.tools.ts:26-39`).

### Instagram Social Intelligence: route exists, not called

All paths start with `/extensions/instagram-social-intelligence/`.

| Path | Permission | Line |
|---|---|---|
| `catalog` | `workspace.read` | :431 |
| `install` (POST) | `sales_operator.install` | :435 |
| `status` | `workspace.read` | :438 |
| `enable` and `disable` | `sales_operator.manage` | :442-446 |
| `install` (DELETE) | `sales_operator.install` | :447 |
| `sync` | `sales_operator.manage` | :450 |
| `rebuild` | `sales_operator.manage` | :453 |
| `summary` | `workspace.read` | :456 |
| `content` | `workspace.read` | :457 |
| `customer-voice` | `workspace.read` | :458 |
| `audience-language` | `workspace.read` | :459 |
| `knowledge-candidates` | `workspace.read` | :460 |
| `shared-content/analyze` | `workspace.read` | :461 |

### Runtime and agent lifecycle: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /runtime/readiness` | `workspace.read` | :376 |
| `POST /runtime/start` | `sales_operator.manage` | :377 |
| `POST /runtime/pause` | `sales_operator.manage` | :381 |
| `POST /runtime/resume` | `sales_operator.manage` | :382 |
| `POST /runtime/stop` | `sales_operator.manage` | :386 |
| `POST /activate`, `/pause` and `/resume` (legacy aliases) | `sales_operator.manage` | :555-563 |
| `PUT /configuration` | `configuration.manage` | :464 |

The web currently has no way to start the agent. As a result, `installation.automatedRepliesEnabled` stays `false` (`salesAgent.service.ts:80`).

### Installation and release: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `GET /catalog` | `workspace.read` | :356 |
| `POST /install` | `sales_operator.install` | :361 |
| `DELETE /install` | `sales_operator.install` | :365 |
| `GET /` (installation and onboarding) | `workspace.read` | :369 |
| `GET /onboarding` | `workspace.read` | :373 |

### Channels the web does not use: route exists, not called

| Path | Permission | Line |
|---|---|---|
| `POST /channels/telegram/begin` | `sales_operator.channel.manage` | :396 |
| `POST /channels/telegram/confirm` | `sales_operator.channel.manage` | :399 |
| `GET /channels/instagram/readiness` | `sales_operator.channel.manage` | :405 |

### Internal-only: no HTTP route

| Capability | Evidence |
|---|---|
| Release packaging and publishing | Done only by scripts: `scripts/package-sales-operator-agent.ts` and `scripts/publish-sales-operator-agent.ts`, through `release.service.ts:67`, `:101` |
| Hub agent worker overview, inspect and set-enabled | Called from `skillPacks/hubAgentWorkerRegistry.ts:59-70`. Exposed only through desktop-session routes `/api/v1/desktop/agents/:packageId/*` (`desktop.routes.ts:223-430`), which require `requireDesktopSession` and so cannot be called from the web |
| Webhook event queue: `SalesWebhookEvent` status, attempts and `dead_letter` | `models/SalesOperator.ts:193-210`, worker at `runtime.service.ts:160-278`. No route lists or replays events |
| Per-message agent processing state: `agentProcessingStatus`, `agentProcessingAttempts`, `agentSafeErrorCode` | `models/SalesOperator.ts:288-292`. These fields appear only as message fields, inside `safeMessage`. No queue view, stuck-job view or retry endpoint exists |
| Outbound delivery retry | `runtime.service.ts:1338-1341` retries automatically. No manual "retry failed message" route exists |
| Channel health history (`SalesChannelHealth`) | `models/SalesOperator.ts:182-191`. No route reads it |
| Agent decision trace (prompt, LLM output, model, `shouldHandoff` / `handoffReason`, context plan) | Logged only: `runtime.service.ts:853-880`, `:926-947`. Partial evidence is visible through message `knowledgeEvidence` and `outcomeContext` |
| Agent-initiated handoff requests | Never created, so no endpoint can surface them. See `sales-agent-flow.md` section 6 |
| Social sync jobs (`SocialSyncJob`) | Processed by `processNextInstagramSocialSync` in the worker (`runtime.service.ts:1530`). Visible only in aggregate through the `status` and `summary` routes |
| Raw Social Intelligence models (`SocialComment`, `SocialEngagementSnapshot`, `SocialContentAnalysis`) | `models/SocialIntelligence.ts:138-145`. Exposed only in aggregate |

### Highest-value items for the web

1. **Inbox.** Use the conversations list and detail, messages, manager reply, takeover and return-to-agent, and suggestions approve, reject and edit-and-send. These replace the inert "Inbox" item.
2. **Runtime start, pause and stop with readiness.** Without these, automated replies never run.
3. **Render the overview, runtime and configuration responses** the web already fetches. Use the attention items, counts, recent activity and insights.
4. **Customers and leads.** These replace the inert "Customers" item. Note the lead status regression in `sales-agent-flow.md` section 8.
5. **Knowledge and Company Knowledge management.** This replaces the inert "Knowledge" top-navigation item. The agent cannot start without at least one approved knowledge source (`salesAgent.service.ts:54`).
6. **Activity.** This replaces the inert "Activity" item and the "Recent activity" empty state.
7. **Analytics and outcomes.** This replaces the inert "Analytics" item.
