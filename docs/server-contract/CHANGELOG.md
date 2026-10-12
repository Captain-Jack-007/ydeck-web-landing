# Web console API — changelog

## Lighter setup (local, not deployed)

Setup is light: the agent handles the conversation itself and learns the shop's facts on its own; the owner only confirms what involves money. Types: `frontend-types.ts`, "agent setup".

- **Readiness is four required steps** (`GET /agent-setup/readiness`, a changed shape): `channel_connected` (30), `learning_done` (25), `money_facts_confirmed` (25), `tested` (20). Every item has `required: true` and a `detail`. `business_basics`, `tone` and `holding_message` moved to a new `optional` list with `done` and `usingDefault`; they never count towards the score. The old keys `source_processed`, `facts_reviewed`, `tone_set`, `holding_message_set` are gone.
- **The agent learns by itself when a channel connects** (Meta and Telegram confirmation): the Instagram profile-and-posts import, then what the team already wrote to customers. In the background; the connection never fails because of it. `learning_done.detail` shows `state` and `progress`. `POST /agent-setup/learn` `{}` (202) starts the same run by hand. Existing imports, with their limits and usage logging.
- **Learning from team replies** makes a source titled "What your team told customers". Only messages a member wrote and sent; never a customer's message, never the agent's own replies, not spam or blocked conversations. E-mail addresses, links, handles, phone and card numbers, order numbers and the greeted name are removed before a model reads it. Its facts are never approved automatically. New setting `learnFromTeamReplies` (default on).
- **Auto-approval by risk** (setting `autoApproveLowRisk`, default on). A fact has `risk`: `money`, `low` or `other`. Low risk, from the shop's own source (profile, website, the owner's file or text), confidence 0.8 or more, no conflict, not time-limited: approved at once with `approvedBy: "auto"` and `autoApprovalRule: "low_risk:<category>"`. Money and policy facts, and everything else, are proposed as before. `POST /company-knowledge/facts/{id}/undo-auto-approval` returns one to proposed; it is then never auto-approved again. Rejecting or disabling an auto-approved fact counts as undoing it. A person's approval or edit sets `approvedBy: "person"`.
- **`knowledge.fact.proposed`** now carries the real counts: `proposed` and `autoApproved`.
- **The test is a conversation.** `POST /agent-setup/test` accepts `{ sessionId?, message, customerLanguage? }` and answers with `sessionId`, `decision` (`replied`, `clarifying_question`, `flagged`, `spam`), `wouldFlag`, `factsUsed`, `passagesUsed`, `wouldCharge` and `turn`. The last 20 turns are kept per session for 24 hours. `DELETE /agent-setup/test/{sessionId}` forgets it. A flagged reply is what the customer would get (the holding message when on, otherwise "I'll check"), never the unsupported answer. `decision: "escalated"` is no longer returned by this route (`POST /agent/preview` is unchanged).
- **Built-in defaults are valid settings.** Nothing optional blocks readiness. The built-in tone is still "Professional, concise, helpful, and transparent."; it was not changed to the friendly preset, because Desktop and existing workspaces read the same default.

- **A fact approved on its own is used while its source still waits for review** (found building the console's test chat against the real server). A learned source stays "awaiting review" as a whole, and that used to hold back every fact of it, including the ones the low-risk rule had approved: the agent could not answer "where are you?" from an address it had approved itself. Now a fact with `approvedBy: "auto"` or `"person"` is used when its source is active, read, and either approved or still awaiting its first review. The source's other facts and its text stay unused until the source is approved. Taking approval back from a source (`POST /knowledge/{id}/unapprove`) still withdraws every fact of it, as does rejecting, switching off or deleting it. No response changes shape.
- **"Where are you?" and "Are you open on Sunday?" find the address and the hours** in the test (English, Russian, Uzbek in both scripts). The test picked facts by shared words, and those questions share none with an address or with opening hours.
- **Uzbek Cyrillic made from Latin is spelled right.** "yoʻq" is "йўқ" (it was "ёъқ"), "-tsiya" and "-tsion" are "ц" ("информация", not "информатсия"), and "kompyuter", "parol", "model" get their soft sign. This is the text customers read when the owner wrote only the Latin script. `npm run migrate:uzbek-placeholders` now rewrites any stored automatic text that is not what the owner's script transliterates to today, so it repairs these as well as the placeholders (`-- --dry-run` to count first). Texts an owner wrote are never touched.
- **A complaint is answered in the customer's language.** The language detector knew shop words ("сколько", "narx") but not everyday ones, so "Заказ пришёл сломанным, и никто не отвечает" or "hech kim javob bermayapti" came back `unknown` and got the English "I'm sorry about this…". It now knows common function words in Russian and both Uzbek scripts, as it already did for English. Shared by the runtime, the preview and the tests.
- **`GET /agent-setup/readiness` has `testChat`**: `{ limit, used, remaining, resetsAt }` for today's test messages, so the test chat can show "37 of 50 left today" before the first message.

**Deploy:** build, restart, then `npm run migrate:uzbek-placeholders` (safe to run again; it only rewrites automatic Uzbek texts that are spelled the old way). Nothing else to migrate: `risk` is worked out from each fact, and facts approved before this have `approvedBy: null`. Desktop: see `docs/desktop-changes.md`.

## Fixes from the console's real-server pass (local, not deployed)

From `docs/server-contract/WEB_REQUIREMENT_AGENT_SETUP.md` in the console repo. Types: `frontend-types.ts`.

- **Uzbek Cyrillic placeholders.** Transliteration leaves anything inside `{…}` as written (`{business}`, `{hours}`). Built-in texts are right as soon as this runs; stored automatic texts are repaired by `npm run migrate:uzbek-placeholders` (`-- --dry-run` to count first).
- **Upload file names** are read as UTF-8: `Прайс мебель.xlsx` is no longer mojibake in `title` and `file.filename`. The separate `title` field is still accepted and still wins.
- **`purpose` on every message** (`MessagePurpose`): `customer`, `agent_reply`, `agent_draft`, `holding_message`, `will_buy_check_in`, `follow_up`, `human`, `note`, `system`.
- **Test allowance.** A test the server could not run (any 5xx) no longer uses up the daily 50, on every test entry point: `POST /agent-setup/test`, `POST /agent/preview`, `POST /company-knowledge/test` and the `company-knowledge-test:invoke` socket event.
- **Test errors** on `POST /agent-setup/test`: `409 NO_KNOWLEDGE_YET`, `503 MODEL_NOT_CONFIGURED`, `503 MODEL_UNAVAILABLE`, `429 TEST_CHAT_LIMIT_REACHED`, each with a readable `message`. The real cause is logged (`SalesOperator.CompanyKnowledgeTestFailed`, fields `failure` and `cause`). `POST /company-knowledge/test` and the socket event keep `COMPANY_KNOWLEDGE_TEST_UNAVAILABLE`.
- **Duplicate upload.** `POST /knowledge/upload` with content that is already a source answers `200` with that source and `duplicate: true` (it was `201`). `POST /knowledge` returns `duplicate: true` too and keeps its status.
- **`GET /credits`** has `viewerIsInternal` (an active admin), for every role. No admin audit record is written.
- **Events.** New: `knowledge.source.updated` (`stage`, `progress` 0–100), `knowledge.fact.proposed` (counts), both needing `knowledge.read`. `credits.alert` is now emitted: once when the balance drops into a more serious level, in `enforce` mode only. `RealtimeEventType` now lists these and `credits.updated`, `knowledge.follow_up.progress`.
- **Realtime CORS.** `/realtime` allows the origins in `AUTH_ALLOWED_WEB_ORIGINS`, the same list that lets the console refresh its session. The console's origin must be in it (development: `http://localhost:3005` is by default).

**Deploy:** `npm run migrate:uzbek-placeholders`, build, restart. Desktop: see `docs/desktop-changes.md`.

## Agent setup, phase 1 (local, not deployed)

Details and examples: `docs/agent-setup/audit-and-plan.md`, section 10. Types: `frontend-types.ts`, "agent setup".

- New base `/sales-operator/agent-setup`: `GET /readiness`, `GET /behaviour`, `PATCH /behaviour`, `POST /test`.
- New permissions: `knowledge.read` (every role), `knowledge.manage` and `knowledge.review` (owner, admin).
- Behaviour: tone presets beside custom instructions (380 characters), hours per weekday with a note, the holding message per language with its switch, and greeting, disclosure and out-of-hours texts in both Uzbek scripts. A script the owner did not write is filled in by transliteration and listed in `automatic`.
- Test: the preview's answer plus `factsUsed`, `sourcesUsed` and `testsRemainingToday`. 50 test messages a day per workspace, shared with `POST /agent/preview`; then `429 TEST_CHAT_LIMIT_REACHED`.
- After review: `GET /behaviour` returns `customInstructionsMaxLength` and `hoursChangedElsewhere`; `tonePreset` can be `custom` (text with no preset, including a tone changed outside this page).
- The holding message is sent when its switch is on and the agent flags a conversation for a person: once per conversation per 24 hours, in the customer's language and script, never in a taken-over chat. Messages have a new `purpose: "handoff_notice"` for these.
- The daily test limit now also covers `POST /company-knowledge/test` and the `company-knowledge-test:invoke` socket event.
- Changed after the second review and the change of direction (plan sections 13 and 14):
  - `holdingMessage` is shown to the owner as "Let the customer know we'll get back to them". Its built-in texts no longer mention a person ("Thanks! Let me check this and get back to you shortly."). A text the owner saved is kept. New texts that say a person will reply are refused with `422 PERSONA_SETTING_INVALID`.
  - `holdingMessage.enabled` is off for every workspace, new ones included, until the owner switches it on.
  - With it on, a flagged turn sends that text instead of the agent's reply, never both. The agent's reply is kept as a pending draft.
  - New `holdingMessage.personTexts` and `personAutomatic`: the text sent when the customer asks for a person. The only one that may mention a manager.
  - New `beforeFlagging: { askClarifyingQuestion, askForContact }`, both on by default: one clarifying question for a question that names nothing, and a request for name and phone when the lead has neither.
  - Every call that approves knowledge returns `followUp` (`WaitingCustomersFollowUp`): which waiting conversations the agent answered and which were outside the messaging window.
  - Greetings, thanks and goodbyes are no longer flagged as "no approved answer".
- Changed after the third review (plan section 15):
  - `followUp` has a new `jobId`. When more than 25 customers are waiting, the rest are answered in the background; progress arrives as the new event `knowledge.follow_up.progress` (`WaitingCustomersProgress`, needs `knowledge.read`).
  - Leads have `lostReason` and `lostReasonSetBy`. The agent marks a lead lost when the customer says they bought elsewhere or no longer need it, and moves it to `negotiation` with priority `high` when the customer says they will order. A stage a person chose is never changed.
  - `conversation.detectedIntent` can now be `purchase_statement`, `lost_statement` or `other_statement`. These messages are answered and never flagged.
  - The request for a phone is sent at most once in a conversation.
- Changed after the fourth review (plan section 16):
  - "Will order" no longer moves the lead to `negotiation`. The lead gets `tags: ["ready_to_buy"]` (new field `lead.tags`) and priority `high`; an early stage moves up to `qualified`. Show the tag as a "Ready to buy" badge.
  - New behaviour setting `willBuyCheckIn: { enabled, texts, automatic }`: one check-in to a customer who said they will buy and went quiet. On by default.
  - Spam: the agent marks a conversation `status: "spam"` and sends nothing. Its inbox state is `closed`, so it is in none of the open states; `status=spam` lists spam on its own. The unfiltered list is unchanged and still returns it. New `POST /conversations/{id}/not-spam` (body `{ expectedRevision? }`) returns it to the inbox and has the agent answer the last message. `detectedIntent` can be `spam`.
- Phase 2, step 2.0 (plan section 17):
  - `POST /knowledge/upload` also accepts `.csv` and `.xlsx`. `sourceFormat` can be `csv` or `xlsx`. Every row becomes one proposed fact, read in code.
  - `GET /knowledge/{id}` returns `table` (`KnowledgeTableView`) for these sources. New `PUT /knowledge/{id}/table-mapping` lets the owner correct which column is which.
  - Long price lists in PDF, DOCX and text are read 20 rows per call instead of in one piece.
- Not used by the agent yet: the agent still reads the single Uzbek text for greeting, disclosure and out-of-hours.
- Unchanged: `GET` and `PUT /configuration`, and every `/knowledge` and `/company-knowledge` route. Saving the configuration through the old route keeps the new settings.

**Deploy:** `npm run migrate:credits` (it also creates the daily counter's indexes), build, restart. No data migration.

## Credits, read API (local, not deployed)

Details and examples: `docs/credits/audit-and-plan.md`, section 13. Types: `frontend-types.ts`, "credits".

- New, read-only: `GET /credits`, `GET /credits/prices`, `GET /credits/usage`, `GET /credits/ledger`.
- New permissions: `credits.read` (every role) and `credits.usage.read` (owner, admin, member). A viewer gets the short balance view and `403` on usage and the ledger.
- New live event `credits.updated` `{ balance, reserved }`.
- Nothing is charged yet. The server runs with `CREDITS_MODE` `off` or `audit`: the balance is 0, `warning` is null, the ledger is empty, and `GET /credits/usage` returns what would have been charged, marked `basis: "would_be"`.
- No write routes yet (top-ups, settings).

## Conversation analysis (local, not deployed)

The agent fills a lead's Interest, City and Value and writes a short conversation summary. Types: `frontend-types.ts` (`Conversation.summary`, `Conversation.analysis`, `Lead.*SetBy`). Tests: `tests/sales-conversation-analysis.test.ts`.

- **When.** The Sales worker reads a conversation once it has had no new message for 30 minutes, and again only after a newer message. Conversations whose last message is more than 30 days old, and spam or blocked ones, are not read. Nothing is sent to the customer and the reply path is unchanged.
- **Summary.** `conversation.summary`: one to three sentences in the conversation's language, with contact details removed. `conversation.analysis.at` says when it was written. It is on the conversation list and detail, not on lead rows.
- **Lead fields.** The language model proposes; the server keeps a value only when the customer's own messages contain it:
  - `interest` and `city` must be the customer's words;
  - `value` needs the customer's own sentence stating that amount and that currency (so "2 mln" without a currency is not stored, and the business's prices never count);
  - a summary containing a number that is not in the conversation is dropped.
- **A person's value wins.** `valueSetBy`, `interestSetBy` and `citySetBy` are `agent`, `person` or null. The agent writes only an empty field or its own earlier value; a value entered before this change counts as a person's. `PATCH` with `null` hands a field back. Finding nothing leaves a field as it is.
- **Failures** (model unavailable, unreadable answer) change nothing and are retried after 15 minutes, doubling up to 6 hours.
- **Audit:** `sales_agent.conversation_analyzed`, with codes only.

**Deploy:** build and restart. No migration. `SALES_OPERATOR_CONVERSATION_ANALYSIS_QUIET_MINUTES` (default 30; 0 turns it off). On the first start the worker reads every conversation active in the last 30 days, one at a time: one model call each.

## Leads worklist (local, not deployed)

From the web team's Leads requirement of 6 October 2026. Types: `frontend-types.ts` (`Lead`, `LeadNextActionCode`, `LeadListQuery`). Tests: `tests/web-console-requests.test.ts`.

- **The agent writes `nextAction`.** While a conversation has an open attention flag, its lead gets one fixed line:
  - `customer_asked_for_person`: "Customer asked for a person";
  - `customer_complained`: "Customer is unhappy: reply personally";
  - `answer_customer_question`: `Answer the customer's question: "…"`, with the customer's own question on one line (contact details removed, at most 200 characters).

  No language model writes it. `nextActionCode` carries the code so the web can localise the line. Otherwise the field stays null.
- **A person's line wins.** `nextActionSetBy` is `agent`, `person` or null, with `nextActionSetByUserId` and `nextActionSetAt`. The agent writes only an empty field or its own earlier line; a line typed before these fields existed counts as a person's. When the flag closes (take-over, resolve, or the agent's later answer) the agent's line is removed. A person who clears the field (`nextAction: null`) hands it back to the agent.
- **`GET /leads` rows** gain `lastActivityAt`, `waitingSince` and `assignee {id, displayName}`. `waitingSince` means what it means on a conversation: set only while the conversation waits for a person. For "untouched since", use `lastActivityAt`.
- **Filters** on `GET /leads` and `GET /leads/export.csv`: `q` (the conversation search: start of a name or username word, two or more characters) and `managerId` = `me`, `none` or a member id.
- **`npm run seed:dev`**: the two seeded leads whose conversation has an open flag carry the agent's line. Reseed to see them.

Not built, as asked: no AI summary of a lead. Still open: the stage mapping (Q4).

Unchanged: `sort=recent_activity` orders by the lead's `updatedAt`, not by `lastActivityAt`.

**Deploy:** build and restart. No migration: the new fields default to null, and existing next actions are treated as a person's.

## Web console requests (local, not deployed)

From the web team's list of 4 October 2026. Types: `frontend-types.ts`, where fields now say **LIVE** (built) or **NEW** (proposed, not built). Tests: `tests/web-console-requests.test.ts`.

- **Leads**
  - `GET /leads`: every row carries `customer {displayName, username}` (all sorts), and `value`, `interest`, `city` (null until a member enters them).
  - `PATCH /leads/{id}`: accepts `value {amount, currency}`, `interest` and `city`; `null` clears one. The agent never fills them.
  - New `GET /leads/export.csv` (owners and admins): the list filters, UTF-8 with a byte-order mark, at most 50 000 rows, cells that would start a spreadsheet formula are neutralised. Audited as `sales_operator.leads.exported`.
  - Not built: `stage` and the `stage` filter. The stage mapping (Q4) is not approved.
- **Agent trail**: new `GET /conversations/{id}/trail`. One item per reply or draft the agent produced: the customer message, what the agent understood, the approved sources it used, and the attention reason when it flagged the conversation. Read from what the runtime already stores, so a message the agent produced nothing for has no item, and `model` is always null.
- **Try the agent**: new `POST /agent/preview` `{message}` (owners and admins). It answers from approved knowledge and never sends, queues or stores a message; the test checks that message, conversation, lead and follow-up records are unchanged. Audited as `sales_agent.preview_run`, without the message text. It does not apply a real conversation's greeting or disclosure.
- **`GET /analytics`** accepts `period` (`today`, `yesterday`, `last_7_days`, `last_30_days`; default `today`) and `timezone`, or `from` and `to` together. Before, a request without `from` and `to` failed with `400`.
- **Local development**: the default allowed web origins are `localhost` and `127.0.0.1` on ports 3005, 3000 and 3006–3008. `AUTH_ALLOWED_WEB_ORIGINS` still replaces the list.
- **`npm run seed:dev`**: a seeded draft links to the customer message it answers, and a seeded attention flag names the message that raised it, as the runtime does. Reseed to see flagged items in the trail.

Checked and already working, no change:

- `q`, `assignee` and `state` on `GET /conversations`. `q` matches the start of a name or username word, so `q=no` finds "Nodira" and `q=ni` finds nothing; it does not transliterate between Cyrillic and Latin.
- `escalation` on conversation detail is filled whenever an attention flag is open. If it is null on a conversation that needs a person, the database has no open flag (for example, one seeded before the attention flags of 3 October): reseed.
- Live updates are on the `/realtime` Socket.IO connection (see "Phase 2c" below).

Not changed: the four list envelopes (`members`, `account/security`, `leads`, `knowledge`). Changing them would break existing clients.

**Deploy:** build and restart. No migration: the new lead fields default to null.

## Knowledge interview (local, not deployed)

Details: `knowledge.md` §9 (§9.5 for what was decided). Routes: `proposal/openapi.yaml`, tag "Knowledge interview" (`x-status: new`). Types: `frontend-types.ts`, "knowledge interview".

- New: `GET /knowledge-interview`, `POST /knowledge-interview/sessions`, `GET …/sessions/{id}`, `GET …/sessions/{id}/next`, `POST …/sessions/{id}/finish`, `GET /knowledge-interview/questions`, `POST …/questions/{id}/answer` (text, url, skip or a conflict choice), `POST …/questions/{id}/answer-file`, `GET /knowledge-interview/summary`, `POST /company-knowledge/facts/approve-many`.
- Company Knowledge facts gain `topic` and `sensitive`; categories, statuses and source types are unchanged.
- The business profile's working hours become an approved fact; the delivery area is marked sensitive.
- Customer questions the agent couldn't answer, and conflicts between sources, become interview questions.
- Migration: `npm run migrate:knowledge-topics` (`-- --down`).

## Persona and Stage 1 follow-ups (local, not deployed)

Details: `persona.md` (now describes what is built) and `web-impact.md`, "Persona".

- The agent introduces itself as the business's virtual assistant inside its greeting (start of a conversation, after 24 h without messages, after a hand-back), answers "Are you a bot?" with that fixed text (en, ru, uz Latin and Cyrillic), never claims to be a person and never writes "As an AI" (a draft that does is regenerated once, then replaced by a safe reply and an `other` attention flag).
- Every persona setting is used: business name, tone, greeting, disclosure, out-of-hours text, banned topics, banned promises, discount policy.
- `PUT /configuration`: `422 PERSONA_SETTING_INVALID` (`details.issues`) when the disclosure no longer discloses or a persona text mentions a person or a hand-over. New optional `businessProfile.timezone`. The old default texts (they mention a manager) are replaced by the new defaults on read and on save.
- Messages that arrived while the old hand-off paused the agent, or while a member held the conversation, are never answered later (`migrate:attention` reports how many).
- Hand-over wording rules are sentence-level and logged per replacement.

## Stage 1 — attention flags (local, not deployed)

Details: `web-impact.md`, "Stage 1". Types: `frontend-types.ts` (`Attention`, `AttentionCountResponse`, `AttentionResolveRequest`).

- The agent no longer pauses itself. It keeps replying and flags the conversation: `no_approved_answer` (normal), `complaint` (high), `asked_for_person` (urgent). Only a take-over stops it. Its replies never mention a person, a team or a hand-over.
- `attention` on conversations (list, detail, events); `state: needs_person` and `waitingSince` follow the open flag.
- New: `GET /conversations?attention=open`, `GET /conversations/attention/count`, `POST /conversations/{id}/attention/resolve` (`expectedRevision`; `409 ATTENTION_NOT_OPEN`).
- The flag clears on take-over, on resolve, or when approved knowledge answers a `no_approved_answer` question inside the messaging window (one follow-up message).
- Email to the team for high and urgent flags only, once per priority.
- Removed: the holding message (setting, defaults, sending), the `handoff.requested` event, `agentPausedAt` updates. Migration: `npm run migrate:attention` (`-- --down` restores).
- Grounding fixes found on the way: approved Q&A added through the API (`qa`) is now used for replies; an FAQ no longer matches on shared question words alone ("how much", "сколько стоит"); an approved Q&A answer is sent in its declared language when the reply model is unavailable; plain English complaints are no longer answered in Uzbek.

## Phase 2c follow-up — existing request shapes kept

- `idempotencyKey` is optional again on `POST …/conversations/{id}/messages`, `POST …/suggestions/{id}/approve` (body optional) and `POST …/suggestions/{id}/edit-and-send`. Without one, the server makes a key per request, as before 4c.
- `GET …/conversations/{id}` clears the shared unread counter again, as before 4c. `?markRead=false` skips that for clients that use `POST …/read`.
- The behaviour changes 4c made on these routes stay (take-over rules, reply window on drafts, grounding); see `web-impact.md`, "Phase 2c".
- `proposal/realtime.md` is marked superseded by what was built.

## Phase 2c — conversations API and live updates

For the web console's inbox. Details and before/after examples: `web-impact.md`, "Phase 2c". Types: `frontend-types.ts`.

- **Conversations** (workspace routes; Desktop's own routes are unchanged):
  - list: `q`, `assignee` and `state` filters, and `state`, `waitingSince`, `unreadForCaller` and `assignee` on each item;
  - detail: `replyWindow`, `escalation`, `customer` and `revision` (and, after the follow-up, still clears unread unless `?markRead=false`);
  - messages: `conversationId`, `createdAt` and `author`;
  - new `POST /read` (per-person read position);
  - new `POST /assign` with the new permission `sales_operator.conversation.assign` (owners, admins).
- **Sending rules:**
  - `idempotencyKey` on send, approve and edit-and-send (optional after the follow-up; required in the first 4c commit);
  - only the holder of a take-over, or an owner or admin, may send in or hand back a taken-over conversation;
  - a member's reply in a conversation nobody holds takes it over;
  - taking over from another member needs `sales_operator.manage`.
- **Live updates** on the existing `/realtime` Socket.IO connection:
  - subscribe with a cursor, get missed events replayed from a 7-day log, then live events;
  - events are filtered by permission (viewers get channel events only);
  - control messages: `ready`, `reset`, `reauth`, `forbidden`;
  - session and membership are re-checked every 5 minutes;
  - payloads carry ids and state only.
- **Redis** (optional, `REDIS_URL`): Redis pub/sub carries events between API processes, and the Socket.IO Redis adapter is attached. Without it, events stay in-process, which is correct for one process.
- **Grounding:**
  - automated replies never use Instagram captions;
  - the agent replies only when an approved source passage, or Company Core facts the reply model confirms, answer the question;
  - otherwise it hands off (`knowledge_missing`) instead of replying vaguely.
- **Fix:** closing the HTTP server no longer loops forever on the event loop, so SIGTERM shuts down cleanly.

**Deploy**
1. `npm ci`: new dependencies `redis` and `@socket.io/redis-adapter` (plus `socket.io-client` for tests only).
2. `npm run migrate:web-console`. It creates indexes (live-update log with TTL, read positions, conversation search and assignee) and backfills the conversation search key. It's idempotent.
3. Optional: set `REDIS_URL`. It's required if more than one API process serves `/realtime` (pm2 cluster or several hosts).
4. Build, then restart.

**Rollback:** deploy the previous commit and run `npm run migrate:web-console -- --down`. That drops the live-update log, the read positions and the two new conversation indexes, and unsets `customerSearchKey`, `assignedAt` and `assignedByUserId`. No pre-existing field is changed.

## Company Knowledge fixes

What the web sees:

| Route | Before | Now |
|---|---|---|
| `PATCH …/company-knowledge/facts/{id}`, `POST …/facts/{id}/approve` · `reject` · `disable` | `500 INTERNAL` once the Company Core existed | `200` with the fact; core, health and summary change straight away |
| `PUT …/configuration` with a changed business profile | could return `500 INTERNAL` | `200`; the core updates |
| `POST …/knowledge/{id}/approve` · `unapprove` · `enable` · `disable`, `DELETE …/knowledge/{id}` | `200`/`204`, but the core was not refreshed | same status; the core is refreshed |
| `PUT …/knowledge/{id}` with only a new `title` | `200`, title not saved | `200`, title saved, approval and `sourceVersion` kept |
| `POST …/company-knowledge/rebuild`, language model unavailable | `500 INTERNAL` | `503 COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE`, retryable. Partial failures stay `200`; each failed source's `errorCode` now gives the real cause |
| `POST …/company-knowledge/imports/instagram`, Instagram unreachable | `500 INTERNAL` | `503 INSTAGRAM_KNOWLEDGE_UNAVAILABLE`, retryable. An expired token gives `409 INSTAGRAM_TOKEN_EXPIRED`; a missing permission gives `403 INSTAGRAM_PERMISSION_MISSING`. No captions stays `409 INSTAGRAM_KNOWLEDGE_UNAVAILABLE` |
| `npm run seed:dev` knowledge | not searchable, legacy values, one `draft` | added like console knowledge: indexed, searchable, two approved and two pending review, plus business-profile facts |

- `web-knowledge-guide.md`:
  - Known issues 1, 2, 3, 5 and 13 are marked fixed.
  - The affected examples are captured again: sources list, Instagram import, edit (rename), re-sync, fact edit, core, health and summary.
  - Two Markdown tables that did not render are fixed.
- `frontend-types.ts`:
  - `CompanyKnowledgeExtractionErrorCode` is new.
  - `CompanyKnowledgeRebuildResponse.sources[]` gains `skipped` and `errorCode`.
  - `KnowledgeErrorCode` gains `COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE`.
- No change to editing an approved source: the edit still goes back to review. The web offers "Save and approve".
- The core fix is also on branch `hotfix/company-core-snapshot` (based on `2b85c08`, without the other changes on this branch), so it can be deployed on its own.

## Company Knowledge guide for the web team (docs only)

- New `web-knowledge-guide.md`: a self-contained guide to building Company Knowledge in the web console — how sources, facts and the Company Core work, a role matrix captured with the seed's owner, member and viewer, every route with real requests and responses (or marked contract), source status rules and a recommended display status, value mappings, editing an approved source, file upload rules, the realtime connection, local development and known issues. Captured locally against the dev seed with all outbound calls blocked.
- `frontend-types.ts` "knowledge" section extended to cover every request, response, event and value list in the guide (`companyExtraction.status` corrected to `not_started | processing | ready | failed`).
- `knowledge.md` gains a corrections section. **New defects found (not fixed, docs-only task):** the Company Core never updates after its first build, so fact edit/approve/reject/disable return `500` and newly approved facts never reach the agent; title-only source edits are silently ignored.

No server code changed.


## Local development seed — `npm run seed:dev`

Gives the web team a workspace with realistic data, served by the real API.

```bash
# .env (local only)
NODE_ENV=development
DATABASE_URL=mongodb://127.0.0.1:27017/ydeck
SEED_USER_EMAIL=web-team@example.test
SEED_USER_PASSWORD=choose-a-local-password      # at least 10 characters
# Recommended: make Meta calls fail locally instead of reaching Meta with the fake token
META_GRAPH_BASE_URL=http://127.0.0.1:9
META_INSTAGRAM_GRAPH_BASE_URL=http://127.0.0.1:9
META_INSTAGRAM_TOKEN_BASE_URL=http://127.0.0.1:9

npm run seed:dev              # create (or recreate) the seed data
npm run seed:dev -- --reset   # remove the seed data only
```

Then sign in to the web app (email + password; all seed users are verified):

| Role | Email | Password |
|---|---|---|
| owner | `SEED_USER_EMAIL` | `SEED_USER_PASSWORD` |
| member | `seed.member+<local part>@<domain of SEED_USER_EMAIL>` | `SEED_MEMBER_PASSWORD`, or `SEED_USER_PASSWORD` + `-member` |
| viewer | `seed.viewer+<local part>@<domain of SEED_USER_EMAIL>` | `SEED_VIEWER_PASSWORD`, or `SEED_USER_PASSWORD` + `-viewer` |

The seed prints the emails and which variable each password comes from, never a password.

**What it creates** (printed with ids when it runs):
- the three users above and the workspace **Seed Shop**, with the `sales_operator` entitlement granted, the Sales Operator package installed and the Sales Agent running;
- one Instagram channel `@seed.shop` with fake external ids and a fake token, automated replies on;
- 12 customers (en, ru, uz-Latn, uz-Cyrl) with conversations: 4 agent-handling (one with a pending agent draft, one with a reply whose delivery could not be confirmed, one older than 24 h so the reply window is closed, one with an appointment booked), 2 needing a person (agent hand-off: customer asked for a person; complaint), 1 **taken over by the member** (the owner sees it held by someone else and gets `409 CONVERSATION_ALREADY_TAKEN_OVER`), 2 closed, 1 spam, 1 blocked, 1 **opted out** (the customer's last message is "stop"; nothing was sent after it);
- 11 leads: new, engaged, qualifying, qualified, handed_off, appointment_booked, negotiation, converted, lost, spam, blocked (stages set by a person are marked);
- 4 knowledge entries: 2 approved, 1 pending review, 1 draft;
- the Sales configuration (defaults, holding message on) and about 50 activity events.

Testing roles: the viewer can open the workspace and channels but gets `403` on every action (and has no conversation or lead read permission); the member can reply and take over but cannot change knowledge or channel settings.

**Guards:**
- refuses unless `NODE_ENV=development` and every host in `DATABASE_URL` is `localhost`, `127.0.0.1` or `::1` (`mongodb+srv` is refused); checked before the server configuration is loaded;
- outbound HTTP (fetch, http, https) is blocked for the whole run, so nothing can reach Meta, an email provider or an LLM;
- refuses if `SEED_USER_EMAIL` belongs to a user the seed did not create.

**Idempotent and removable:** the seed user and workspace have fixed ids derived from the namespace `ydeck-dev-seed`. Every run first deletes everything in the seed user's workspaces (any document with that `workspaceId`) and the seed user's own records (any document with that `userId`), then recreates the data. `--reset` does only the deletion. Nothing outside the seed workspace is touched. The published Sales Operator release record is shared by all local workspaces and is kept.

**Using the seed channel:** nothing is ever delivered to Instagram. With the recommended `META_*_BASE_URL` settings, sending, "Test" and "Refresh" fail locally (as delivery or connection errors); without them those actions would call Meta with the fake token, and the seed prints a warning.

Code: `src/modules/devSeed/` (guards in `devSeedGuard.ts`), `scripts/seed-dev.ts`. Test: `tests/dev-seed.test.ts` (guards, network block, seed → sign in → real endpoints → re-seed → reset).


## Phase 2a–2b (branch `api/web-console`, 2026-10-02)

### 2a. Real hand-off when the agent decides a person is needed — `69dc49e`

Triggers: the customer asks for a person (`customer_requested_human`), a complaint (`complaint_detected`, respects `handoff.complaintEscalation`), or no reliable approved answer (`knowledge_missing`). An opt-out is not a hand-off.

What happens, once per customer message:
- the conversation is paused for the agent: `agentPausedAt`, `agentPausedReason`, `status: "waiting_for_manager"`, `revision` +1;
- a `SalesHandoff` with `status: "requested"`, `reasonCode`, `reason`, `triggerMessageId`;
- **one** holding message (`purpose: "handoff_notice"`), only if automated replies are allowed on that channel; the agent's own answer, a draft and follow-ups are never produced; scheduled follow-ups are cancelled;
- every active member with `sales_operator.conversation.reply` and a verified email gets one email (their language: en/ru/uz-Latn/uz-Cyrl/zh; customer name and channel, never message text); the outcome is stored in `handoff.notification` (`sent | partial | failed | no_recipients | unavailable`);
- audit event `sales_agent.handoff_requested`.

While paused the agent processes nothing for that conversation; any agent message other than the holding notice is restricted at send time (`HUMAN_HANDOFF_REQUIRED`). People can still reply.

Take-over accepts the agent's requested hand-off (status `active`, reason kept) instead of expiring it. `POST …/return-to-agent` works for paused conversations, clears the pause and marks the hand-off `returned_to_agent`.

Configuration (`PUT …/configuration`), optional, defaults applied when absent:

```json
{ "handoff": { "…": "…", "holdingMessage": { "enabled": true, "text": { "uz": "Xabaringiz uchun rahmat. Jamoamiz aʼzosi tez orada javob beradi.", "ru": "Спасибо за сообщение. Сотрудник нашей команды скоро вам ответит.", "en": "Thanks for your message. A team member will reply shortly." } } } }
```

Decisions taken here (please review):
- **Holding message only where automated replies are on.** With automated replies off (the default), the hand-off, pause and email still happen, but no holding message is sent; sending it would be an automated reply the workspace has not enabled.
- **Who is emailed:** every active member who can reply (owner, admin, member), pending Q14.
- **Email link:** `WEB_APP_URL/sales-operator/conversations?conversation=<id>` — the web console must handle that URL (or tell me the route).
- Email delivery uses the existing Resend sender (`AUTH_MAIL_PROVIDER`); with `disabled`, the hand-off records `notification.status: "unavailable"`. No retry beyond the sender's own retries yet (notification service is Phase 6).

### 2b. Entitlement bypass closed; viewers read-only — `ea05ee2`, `a8c301c`

- `updateChannelSettings` enforces `agents.sales_operator.automatic_replies_enabled` itself whenever automated replies are turned on, so the Operator's `update_auto_reply` tool can no longer skip it (the route and Desktop paths keep working).
- New permission `sales_operator.operator.use` (owner, admin, member; not viewer) now gates `POST …/invoke`, the operator socket, `POST …/operator/conversations`, `POST …/company-knowledge/test` and its socket, and `POST …/extensions/instagram-social-intelligence/shared-content/analyze` (all previously `workspace.read`).
- Compat deck API: `PATCH /api/decks/:id/outline` and `POST /api/decks/:id/approve` require `deck.update`, `POST /api/decks/:id/cancel` requires `job.update`, `DELETE /api/sources/:id` requires `asset.create` (all previously read-level).
- Reads are unchanged; knowledge search and report question answering stay open to viewers (read-only POSTs).

Verification: typecheck pass; 1,373 tests without a database — 1,372 pass, 1 skipped; 44 real-Mongo tests run one at a time — 40 pass, 3 fail, 1 earlier timeout fixed: the same 3 pre-existing failures as Phase 1 (`REPORT_INTELLIGENCE_DISABLED`, Company Knowledge `ConflictingUpdateOperators`, SAP `manifestSha256`). The Meta integration test's limit was raised to 60 s (it now covers the hand-off and takes ~26 s); it passes. New tests fail against the code before each change.

Deploy: no new environment variables or migrations; new fields are additive. Same steps as Phase 1 below.


## Phase 1 — security and data-correctness fixes (branch `api/web-console`, 2026-10-02)

Base: `origin/smart` at `2b85c08`. One commit per item. All existing endpoints stay backward-compatible; new request fields are optional.

### 1. Agent skills scoped to the workspace (H-4) — `5152480`

- `PluginPack` gains `ownerWorkspaceId` (null = shared catalogue).
- The agent's `manage_skills` tool lists the shared catalogue plus the caller's own skills; `update`/`delete` only match the caller's own agent skills.
- `GET /v1/plugins` and `GET /v1/plugins/:slug` return the shared catalogue only (agent skills from all workspaces were listed before).
- `POST /v1/workspaces/:workspaceId/installed-packs` accepts catalogue packs or the workspace's own skills.
- Agent skills created before this change have no owner and are **hidden** (kept in the database, not deleted). See "Deploy" for how to list them.

**Frontend:** none.

### 2. `/v1` login check scoped to decks paths — `a038b55`

What it did before: it **blocked public routes**; it did **not** expose protected ones. Every `/v1` router mounted after the decks router required a login, so these returned `401 AUTH_REQUIRED` to anonymous callers: `GET /v1/templates[/:slug]`, `/v1/design-templates/*` (incl. thumbnails/previews), `/v1/design-systems/*`, `/v1/plugins[/:slug]`, `/v1/billing/plans`, `POST /v1/integrations/telegram/webhook`; unknown `/v1/*` paths returned 401 instead of 404.

Now: those routes are public again; `/v1/decks`, `/v1/jobs`, `/v1/projects`, `/v1/workspaces/:id/projects` still require login; every other protected `/v1` route keeps its own check.

The legacy `POST /v1/integrations/telegram/webhook` is reachable again, so it now **fails closed**: without `TELEGRAM_WEBHOOK_SECRET` configured, or with a wrong `X-Telegram-Bot-Api-Secret-Token`, it returns 401 (constant-time comparison).

**Frontend:** none (the web uses `/api/v1`). Desktop builds that read `/v1/templates` or thumbnails anonymously start working.

### 3. Sessions (H-1) — `96b2b7a`

- `GET /api/v1/account/sessions` returns **live sessions only** (active, not revoked, not expired) — the same definition the security summary counts.
- `GET /api/v1/auth/sessions` reports sessions past expiry as `"status": "expired"`.
- A browser that signs in (email + password, email code, Google) while it still holds a refresh cookie revokes the session behind that cookie (`revocationReason: "superseded_by_new_login"`). Other browsers and devices are not affected.
- New in-process job every 15 minutes: marks expired sessions `expired`, deletes expired/revoked sessions `AUTH_SESSION_RETENTION_DAYS` (default 30) after their expiry. Revoked sessions are kept until their own expiry so refresh-token reuse detection still works.
- Refresh rotation was already correct (new token per refresh, family revoked on reuse) and is unchanged.

Example — `GET /api/v1/account/sessions` (shape unchanged; fewer rows):

```json
{ "sessions": [ { "id": "6a1f…", "type": "web", "status": "active", "current": true, "deviceName": null, "platform": null, "browser": null, "approximateLocation": null, "createdAt": "2026-10-02T08:00:00.000Z", "lastSeenAt": "2026-10-02T09:12:00.000Z", "expiresAt": "2026-11-01T08:00:00.000Z", "revokedAt": null } ] }
```

**Frontend:** the count shown on the sessions page will drop to real sessions; no code change needed.

### 4. Devices (H-2) — `39bd0e4`

- Re-pairing a computer that **its owner** revoked reuses the same device (status back to active, trust `standard`) after the new pairing approval, instead of forcing a new installation id. Admin blocks and revocations by anyone else (e.g. account deletion) are still refused.
- One definition of "active desktop computers" (desktop, `status: active`, not revoked) is used by both `GET /api/v1/account/devices` and the security summary's `activeDesktopDeviceCount`.
- `GET /api/v1/account/devices` returns active computers by default; `?includeRevoked=true` returns history.

**Frontend:** the device list now matches the summary; add an optional "show revoked" toggle using `includeRevoked=true`. **Desktop (recommended):** on `DEVICE_REVOKED`, re-pair with the **same** installation id instead of generating a new one.

### 5. Telegram automated replies off by default — `fe41270`

New Telegram connections start with `automatedRepliesEnabled: false` (as Meta already did). Reconnecting a live connection keeps its current setting.

**Frontend:** after connecting Telegram, show automated replies as off. Not changed in this phase: the Sales Operator agent tool `update_auto_reply` still skips the `automatic_replies_enabled` entitlement check (audit `sales-agent-flow.md` §4).

### 6. Lead stage set by a person is never overwritten — `5a9c1c5`

- Leads record `statusSetByUserId` and `statusSetAt` when a person changes the stage (`PATCH …/leads/:leadId`).
- The agent only moves leads within `new`, `engaged`, `qualifying`, `qualified`, and never when a person set the stage. The check is atomic. Score and score evidence are still recorded.

Example — lead after a person moved it (new fields appear in `GET …/leads/:leadId`):

```json
{ "id": "6a20…", "status": "negotiation", "statusSetByUserId": "65f0…", "statusSetAt": "2026-10-02T09:30:00.000Z", "score": 45, "revision": 4 }
```

### 7. Recovery of work left by a crashed worker — `926b3f2`, `3a9a372`

- Inbound messages stuck in `processing` for more than 5 minutes are reclaimed if younger than 24 hours and attempts remain; otherwise they are marked `failed` with `agentSafeErrorCode: "AGENT_PROCESSING_ABANDONED"` (the agent never answers a customer days late).
- Re-processing is idempotent: if the message's reply or draft already exists it is marked processed without a new decision; a message's lead score is never counted twice.
- Outbound messages stuck in `sending` for more than 5 minutes become `deliveryStatus: "failed"`, `safeErrorCode: "DELIVERY_OUTCOME_UNKNOWN"`, and are **never resent automatically** (the provider may already have delivered them). They appear as `FAILED_REPLY` attention items.
- New message fields: `agentProcessingClaimedAt`, `deliveryClaimedAt`.

**Frontend:** show `DELIVERY_OUTCOME_UNKNOWN` as "Delivery could not be confirmed — check the chat before resending".

### 8. Revisions enforced on concurrent writes — `1c84f44`

Optional `expectedRevision` (integer) on:

| Endpoint | Body |
|---|---|
| `POST …/conversations/:id/takeover` | `{ "expectedRevision": 2 }` (body optional) |
| `POST …/conversations/:id/return-to-agent` | `{ "expectedRevision": 3 }` (body optional) |
| `POST …/conversations/:id/close` · `/reopen` · `/block` | `{ "expectedRevision": 4 }` (body optional) |
| `PATCH …/leads/:leadId` | add `"expectedRevision": 3` |
| `PATCH …/channels/:connectionId/settings` | add `"expectedRevision": 7` |
| `PUT …/configuration` | add `"expectedRevision": 2` (`0` = not saved yet, as `GET /configuration` reports) |

Behaviour:

- Stale `expectedRevision` → `409` with the current revision.
- Without `expectedRevision` the writes are still atomic:
  - take-over never takes a conversation from another person → `409 CONVERSATION_ALREADY_TAKEN_OVER`; a retry by the holder is a no-op; sending the current revision performs a deliberate transfer (the previous active hand-off is expired);
  - lead updates conflict instead of losing a concurrent edit → `409 LEAD_REVISION_CONFLICT`;
  - a configuration save with a stale revision never creates a second record.
- Conversation `revision` changes only on people's state changes (take-over, return, close, reopen, block) — not on customer messages.

Example conflict:

```http
POST /api/v1/workspaces/65f0…/sales-operator/conversations/6a21…/takeover
Content-Type: application/json

{}
```

```json
{ "error": { "code": "CONVERSATION_ALREADY_TAKEN_OVER", "message": "Another team member has already taken over this conversation.", "details": { "retryable": false, "remediation": "Reload the conversation; to take it over anyway, retry with its current revision.", "correlationId": "…", "currentRevision": 2 }, "requestId": "…", "retryable": false } }
```

New error codes (all 409): `CONVERSATION_REVISION_CONFLICT`, `CONVERSATION_ALREADY_TAKEN_OVER`, `LEAD_REVISION_CONFLICT`, `CONFIGURATION_REVISION_CONFLICT`, `CHANNEL_REVISION_CONFLICT`.

**Frontend:** send the `revision` from the last read with each of these writes; on 409 reload and show "Someone else changed this — reloaded". For take-over, offer "Take over anyway" that retries with `details.currentRevision`.

### Tests added

`tests/agent-skills-tenant-isolation.test.ts`, `tests/v1-mount-auth-scope.test.ts`, `tests/auth-session-lifecycle.test.ts`, `tests/desktop-device-repairing.test.ts`, `tests/sales-operator-telegram-default-replies.test.ts`, `tests/sales-operator-stale-work-recovery.test.ts`, `tests/sales-operator-revision-conflicts.test.ts`, and lead-stage + crash-recovery cases in `tests/sales-operator-meta.integration.test.ts`. Real-Mongo tests run when `WEB_CONSOLE_TEST_MONGO_URL` (a server URL, no database name) is set; each file creates and drops its own database (`tests/fixtures/disposableMongo.ts`). Each new test was also run against the pre-fix code and failed there.

### Verification (local, 2026-10-02)

| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run build` | pass |
| `git diff --check` (branch vs `origin/smart`) | clean |
| All test files without a real database (`node --import tsx --test …`, 1,373 tests) | 1,372 pass, 0 fail, 1 skipped |
| All real-Mongo test files, one at a time (`--test-concurrency=1`) on a local replica set, 36 tests | 33 pass, 3 fail |
| The same 3 failing tests on the base commit `2b85c08` | the same 3 fail with the same errors — **pre-existing, not caused by Phase 1** |

Pre-existing failures: `report-intelligence-lifecycle.integration` (`REPORT_INTELLIGENCE_DISABLED`), `sales-operator-company-knowledge` (Mongo `ConflictingUpdateOperators` on `snapshotVersion`), `sap-sandbox-demo-registry.integration` (`manifestSha256` validation).

Running every file in parallel in one process tree (`node --test $(find tests …)`) times out the real-Mongo integration tests (each builds indexes for all models while browser tests run) and the transaction tests need a replica set; run them as above. Each real-Mongo test used its own uniquely named local database, dropped afterwards. No production system was contacted.

### Deploy

Production currently runs a `dist/` built on 2026-08-14 against checkout `2b85c08` (observed on the droplet), so this deploy also ships everything merged since August. In order:

1. **Back up** `sessions`, `salesmessages`, `salesleads`, `pluginpacks` (`mongodump --collection …`). Step 5 deletes old session rows and changes stuck message states; neither is reversible without the backup.
2. **Check config before restarting** (the new build enforces production config at boot; a failure takes the API down):
   ```bash
   cd /srv/ydeck/releases/prod-main
   git fetch && git checkout <merged commit>
   npm ci
   node --import tsx -e "require('./src/config/env'); console.log('config OK')"
   ```
   It must print `config OK`. Known requirements from the Meta setup: HTTPS `PUBLIC_BASE_URL`, `WEB_APP_URL`, `INSTAGRAM_APP_ID`/`INSTAGRAM_APP_SECRET` (≥24 chars), `META_WEBHOOK_VERIFY_TOKEN` (≥24 chars), strong `AUTH_TOKEN_HASH_PEPPER` (keep the existing value).
3. **Environment:**
   - optional `AUTH_SESSION_RETENTION_DAYS` (default 30);
   - `TELEGRAM_WEBHOOK_SECRET` only if the legacy Telegram account-linking webhook is used (it now rejects requests without it);
   - after the rebuild, `META_WEBHOOK_VERIFY_TOKEN` is the name the server reads (the temporary `SALES_OPERATOR_META_WEBHOOK_VERIFY_TOKEN` alias still works).
4. **Optional pre-checks** (counts what the first run will change):
   ```js
   db.sessions.countDocuments({ status: { $in: ['expired','revoked'] }, expiresAt: { $lte: new Date(Date.now() - 30*864e5) } }) // will be deleted
   db.salesmessages.countDocuments({ direction: 'outbound', deliveryStatus: 'sending' })                                     // → DELIVERY_OUTCOME_UNKNOWN
   db.salesmessages.countDocuments({ direction: 'inbound', agentProcessingStatus: 'processing' })                            // reclaimed if <24h old, else failed
   db.pluginpacks.find({ 'manifest.source': 'agent_skill', ownerWorkspaceId: { $exists: false } }, { slug: 1, name: 1 })    // agent skills that become hidden
   ```
5. **Build and restart:** `npm run build && pm2 restart ydeck-api-prod --update-env`, then `pm2 logs ydeck-api-prod --err --lines 30 --nostream` must show no startup errors. Indexes (`pluginpacks.ownerWorkspaceId`) are created on start (Mongoose `autoIndex`). No data migration script is needed.
6. **Smoke checks:** `curl -s -o /dev/null -w '%{http_code}' https://api.ydeck.app/v1/plugins` → `200`; the Meta webhook verification still returns the challenge; the web sessions and devices pages show matching counts.
7. **Instagram connect** (from the Meta setup): the rebuilt server defaults `agents.sales_operator.instagram_enabled` to on, but an existing `false` flag document in MongoDB still wins — run `npm run migrate:sales-operator` or update the flag document.

Rollback: redeploy the previous build and restore the step-1 backup if needed. The new fields are additive and ignored by the old code.

### Not in this phase

Account/workspace deletion purge (1.5), viewer permissions (1.6), agent-detected hand-off (1.8), Telegram per-chat dedup and constant-time secret (1.11), separate encryption key (1.12), the `update_auto_reply` entitlement bypass, and making `expectedRevision` required once clients send it.
