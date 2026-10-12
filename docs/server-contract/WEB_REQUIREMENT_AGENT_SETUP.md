# Requirement for the server: Agent setup, credits and realtime

From the web console, 11 October 2026. Everything below was checked against the
running local server (branch `agent-setup/knowledge`, seeded owner, `Seed Shop`),
by using each new screen in a browser and reading what came back. Where the
contract documents and the server disagree, the server's behaviour is what is
recorded here.

Unlike the other files in this folder, this one is written by the web side. It
is the list of things the console could not fix by itself.

## 1. Wrong today

| # | What | What the server does | What the console needs |
|---|---|---|---|
| 1.1 | **`purpose` is missing from messages.** | `safeMessage()` (`operations.service.ts`) does not copy `purpose`, so no message in `GET /conversations/{id}` or `/messages` carries it. The changelog says messages have `purpose: "handoff_notice"`. | `purpose: message.purpose ?? null` in `safeMessage()`. The console already labels these "Sales Agent · automatic message"; today the label can never appear and the holding message reads as something the agent wrote. |
| 1.2 | **Uploaded file names are decoded as Latin-1.** | `Прайс мебель.xlsx` comes back as `ÐÑÐ°Ð¹Ñ Ð¼ÐµÐ±ÐµÐ»Ñ.xlsx` in both `title` and `file.filename`. Every Cyrillic file name is affected. | Decode the multipart file name as UTF-8. The console now sends `title` as its own form field, so the title is right, but `file.filename` is still wrong. |
| 1.3 | **Placeholders are transliterated.** | The automatic Uzbek Cyrillic templates come back as `Мен {бусинесс}нинг виртуал ёрдамчисиман` and `Иш вақтимиз: {ҳоурс}.` The placeholders `{business}` and `{hours}` were transliterated with the text, so they will not be filled in. | Leave `{…}` placeholders untouched when transliterating. Seen in `templates.disclosure` and `templates.outOfHours` on a workspace that never edited them. |
| 1.4 | **A test that did not run uses up the daily allowance.** | With no model configured, `POST /agent-setup/test` answers `503 COMPANY_KNOWLEDGE_TEST_UNAVAILABLE`, and each of those counts: after 50 failures the answer is `429 TEST_CHAT_LIMIT_REACHED`, while readiness still reports `tested: { sent: 0, needed: 3 }`. | Count a test against the allowance only when it produced an answer. |
| 1.5 | **The test error does not say why.** | `503 COMPANY_KNOWLEDGE_TEST_UNAVAILABLE`, "The Sales Agent knowledge test is temporarily unavailable." The cause here was that no model is configured, which is not temporary. | A code per cause (no model configured, provider error, no knowledge yet) with a sentence an owner can act on. |
| 1.6 | **Uploading the same file again answers `201` with the earlier source.** | The source is matched by content and returned as if created. The console says "uploaded" for a file that was already there. | `200` with the existing source (or a flag such as `alreadyExisted: true`), so the console can say "This file is already here". |

## 2. Missing: please add

| # | What | Why |
|---|---|---|
| 2.1 | **`viewerIsInternal: boolean` on `GET /credits`** (or the same fact on `GET /me`). | In `audit` mode the credits panel must be shown to YDeck staff and never to a workspace owner. Nothing the web can read says who is staff: `/me` has no such field, and probing an `/admin` route would write an admin audit record every time a customer opened Billing. The console reads `viewerIsInternal` and treats its absence as "not staff", so in audit mode **nobody sees the panel until this exists**. |
| 2.2 | **Whether each text is still the built-in one.** | "Suggested" and "Use this text" exist for the holding message only, because readiness says whether it was ever saved. The person-request text, the check-in text and the three templates have no such signal, so the console cannot tell a built-in text from an identical saved one. A `builtIn: AgentSetupLanguage[]` beside each `automatic` list would do. |
| 2.3 | **`detail.missing` on the `business_basics` readiness item.** | The console works out what is missing from two other responses, by repeating the server's rules (including the placeholder company names). One list from the server would remove the copy. |
| 2.4 | **The realtime types.** | `credits.updated`, `credits.alert` and `knowledge.follow_up.progress` are emitted (`WORKSPACE_EVENT_TYPES`) but are not in `RealtimeEventType` in `frontend-types.ts`. |

## 3. Worth knowing, not wrong

- **`holding_message_set` is done once anything under `holdingMessage` has been
  saved.** That includes the switch alone: turning it on and off marks the item
  done without the text ever being looked at. The console matches this ("Saved"
  appears when the server says done). If the item is meant to mean "the owner
  confirmed the text", the server should set `savedAt` only when `texts` is sent.
- **`business_basics` does not include the time zone.** The console lists the
  time zone as missing while it is unset, because hours without one mean nothing,
  but the item turns done without it.
- **`POST /conversations/{id}/not-spam`** returns the conversation itself, not
  `{ conversation }`. The console's type was wrong and is corrected.
- **The seed has nothing to show for two screens:** no lead carries a tag or a
  lost reason (the one `lost` lead was set by a person), and the spam
  conversation has `spamMarkedAt: null` and `detectedIntent: null`. One lead with
  `tags: ["ready_to_buy"]` and one with `lostReason: "bought_elsewhere"` would
  let the badges be checked on real data.
- **Locally credits are `off`,** so `audit` and `enforce` were not seen on a real
  server. In `off` mode `GET /credits/usage` still answers with
  `basis: "would_be"`.

## 4. Found while building the lighter setup and the test chat (12 October 2026)

Sections 1 and 2 are fixed on the server (changelog, "Fixes from the console's
real-server pass"). These were found afterwards, using the new Agent setup page
and "Try your agent" against the local server, and are fixed there too
(changelog, "Lighter setup").

| # | What was wrong | What the server does now |
|---|---|---|
| 4.1 | **Facts the agent approved by itself were not used.** A learned source stays "awaiting review" as a whole, and that held back every fact of it, including the ones the low-risk rule had approved. Asked "Where are you?", the test chat flagged the question as having no approved answer while the address sat approved in the knowledge card. | A fact approved on its own (`approvedBy` `auto` or `person`) is used while its source awaits its first review. Un-approving, rejecting, switching off or deleting a source still withdraws all of its facts. |
| 4.2 | **"Where are you?" and "Are you open on Sunday?" found nothing** even with the address and hours approved: the test picked facts by shared words, and those questions share none with an address or opening hours. | They find the address and the hours, in English, Russian and both Uzbek scripts. |
| 4.3 | **The chat could not say how many test messages are left before the first one was sent.** The count came back only with an answer. | `GET /agent-setup/readiness` has `testChat: { limit, used, remaining, resetsAt }`. |
| 4.4 | **Uzbek Cyrillic made from Latin was misspelled:** "yoʻq" came out as "ёъқ" (it is "йўқ"), "informatsiya" as "информатсия". This is the text a customer reads when the owner wrote only the Latin script. | Spelled right, and `npm run migrate:uzbek-placeholders` rewrites stored automatic texts that were written the old way. |
| 4.5 | **A Russian or Uzbek complaint was answered in English.** "Заказ пришёл сломанным, и никто не отвечает. Это ужасно!" came back with `language: "unknown"` and the English "I'm sorry about this…". The detector knew shop words, not everyday ones. | Detected as Russian, Uzbek Latin or Uzbek Cyrillic, and answered in that language. |

### Still open

- **No AI model is configured locally,** so `POST /agent-setup/test` answers
  `503 MODEL_NOT_CONFIGURED` for anything that needs one. The screenshots of a
  conversation were taken with a second copy of the same server pointed at a
  stand-in model that answers from the prompt's approved evidence. The console,
  the routes, the grounding and the decisions were the real ones; only the
  sentence the model writes was not. Worth one pass with a real key before
  release, mainly for the Uzbek Cyrillic replies.
- **A question in Uzbek Cyrillic does not find knowledge written in Uzbek Latin.**
  "Етказиб бериш қанча?" was flagged as having no approved answer while
  "Yetkazib berish qancha?" is answered from the delivery source. Retrieval
  compares the scripts as written. Matching on one script (transliterate the
  question, or index both) would fix it.
- **Answers written from a source's text name the source, not a fact,** so
  "Fix this" can only open the source. Per-passage detail would let the owner
  see which sentence was used.
- **The explanation under a "Needs attention" item** (`operational.attention.items[].explanation`)
  comes in English whatever the person's language. A code per item, or the
  text in the person's `preferredLanguage`, would let it be translated.
