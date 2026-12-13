# What the web console needs from the API

From the web team, 4 October 2026. Everything below was checked against the
running local server with `npm run seed:dev` (seeded owner), not read off a
document — where a claim came from a doc and the server disagreed, the server
wins and that disagreement is listed in §2.

The headline: **most of what we thought was missing already works.** The bigger
problem is that `docs/api-audit/frontend-types.ts` marks live fields as `NEW`,
so the web built around their absence and is currently under-using the API.

---

## 1. Genuinely missing — please build

| # | What | Why the web needs it | Evidence today |
|---|---|---|---|
| 1.1 | **Customer on a lead list row** (`displayName`, `username`) | The Leads table's first column. We currently fetch `GET /conversations?limit=50` purely to join names by `conversationId`, which is an extra request and silently breaks past the first page. | A lead row has `conversationId` but no customer. |
| 1.2 | **Lead `interest`, `city`, `value`** (or confirm they are not planned) | Three of the seven columns in the approved design. They are omitted from the UI rather than invented. `PATCH /leads/{id}` also has no `value`, so the value column could not be edited even if it were displayed. | Not on the row; not in `salesOperatorLeadUpdateSchema`. |
| 1.3 | **`GET /conversations/{id}/trail`** | The "Agent trail" panel in the design — what the agent understood, checked and decided. | `404 NOT_FOUND` on a real conversation id. |
| 1.4 | **Populate `escalation`** | The field is returned but is always `null`, including on conversations whose `needsAttention` is true. Without it the "Why the agent stopped" panel cannot be shown, so it is hidden. | `escalation: null` on a seeded hand-off. |
| 1.5 | **Lead CSV export** | "Export CSV" in the design; the button is not rendered. | No route. |
| 1.6 | **A dry-run knowledge/agent test that never sends** | "Try the agent" in Agent setup. We will not ship a test button that could message a real customer. | `POST /company-knowledge/test` exists but we could not confirm it never delivers. |
| 1.7 | **Realtime events** (Phase 2.7) | We poll: list every 10s, open thread every 5s, paused on a hidden tab. All of it sits behind one hook (`useConversationUpdates`) so switching to Socket.IO is a one-file change. | — |

## 2. Exists, but the contract docs say otherwise — please correct the docs

These cost us real rework. Each is marked `NEW` (i.e. not yet available) in
`frontend-types.ts`, but is live on the seed today:

| Field / route | Doc says | Server actually does |
|---|---|---|
| `state`, `unreadForCaller`, `assignee`, `waitingSince` on conversation rows | NEW | all four present |
| `replyWindow` on conversation detail | NEW | present, e.g. `{closesAt, isOpen:false, humanAgentClosesAt:null}` |
| `customer` on conversation detail | NEW | present with `displayName`, `username`, `avatarUrl`, `language`, `city` |
| `POST /conversations/{id}/read` | Phase 2.5 | returns `200` |
| `POST /conversations/{id}/assign` | Phase 2.5 | works with `{userId, expectedRevision}`; `userId: null` unassigns |
| `statusSetByUserId`, `statusSetAt` on leads | absent from the Lead type | present |
| `fields` on leads | `Record<…>` | **absent** on most rows, not an empty object — so it must be optional |

Also:

- **`GET /analytics` ignores `period`.** The guide documents
  `period=today|yesterday|last_7_days|last_30_days` with a default, but any
  request without `from` and `to` fails with
  `BAD_REQUEST … expected date, received Invalid Date` on both fields.
  `?from=2026-09-01&to=2026-10-04` returns `200`. Either fix `period` or drop it
  from the docs and mark `from`/`to` required.
- **Inconsistent response envelopes.** `GET /workspaces/{id}/members` returns a
  bare array, `GET /account/security` returns `{data: …}`, `GET …/leads`
  returns `{leads, page}`, `GET …/knowledge` returns `{sources}`. Four shapes
  for four list endpoints. Not urgent, but it is a recurring source of
  client-side bugs; one envelope would help.

## 3. Behaviour we could not interpret

**`q`, `assignee` and `state` on `GET /conversations` return `200` with zero
rows.** We cannot tell whether they are implemented and matching nothing, or
accepted and silently filtering everything out. On the seed:

- `?q=ni` → 0 rows, though "Nodira Aliyeva" and "Нодира" are both present
- `?state=needs_person` → 0 rows, though 2 seeded conversations need a person
- `?needsAttention=true` → 3 rows (so the endpoint itself filters fine)

Until this is clear the web does not offer search or the assignee filter, and
derives "needs a person" from `needsAttention` instead of `state`.

## 4. Product decisions blocking UI

- **Q4 — lead stage mapping.** Still unapproved, so the Leads page shows all
  eleven server statuses as chips instead of the five stages in the design. The
  chip row wraps to two lines as a result. This is the single highest-value
  decision for that page.
- **Q8 — may members (not admins) approve drafts and take over?** Drives the
  permission checks on send and approve.

## 5. Small things found while integrating

- **The dev CSRF origin allowlist is `localhost:3005` only**
  (`DEVELOPMENT_WEB_ORIGINS` in `src/config/auth.ts`). Any other port gets
  `403 AUTH_CSRF_INVALID` on `/auth/refresh`, which presents as "signed in, then
  immediately signed out" and is hard to diagnose. It cost us roughly a day.
  `AUTH_ALLOWED_WEB_ORIGINS` overrides it, so this is only about the default —
  adding `3000` and `3006–3008` would save the next person.
- **The dev seed is excellent.** Eleven leads across every status, Cyrillic and
  Latin names, a closed reply window and an unconfirmed delivery all caught real
  bugs in our code. More of this, please.

## 6. What we are NOT asking for

Company Knowledge is complete from our side: sources, facts, conflicts,
coverage, readiness and the knowledge test all exist and work. We have only
surfaced approved answers so far — that is our backlog, not yours.
