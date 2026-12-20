import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { YDeckApiError, clearApiAccessToken } from "@/src/api/client";
import * as creditsApi from "@/src/api/credits";
import * as agentSetupApi from "@/src/api/sales-operator/agent-setup";
import type { BusinessHours, ReadinessItem } from "@/src/api/sales-operator/agent-setup";
import { automaticPurposeKey, intentKey, setConversationState } from "@/src/api/sales-operator/conversations";
import * as knowledgeApi from "@/src/api/sales-operator/knowledge";
import type { KnowledgeFact, KnowledgeTableMapping, WaitingCustomersFollowUp } from "@/src/api/sales-operator/knowledge";
import { isReadyToBuy, leadStatusKey, lostReasonKey, nextActionKey } from "@/src/api/sales-operator/leads";
import { en } from "@/src/i18n/dictionaries/en";
import { translator } from "@/src/i18n/translate";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearApiAccessToken();
});

/** Capture the requests a call makes and answer each with `body`. */
function captureFetch(body: unknown = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

function apiError(code: string, status: number, details?: unknown, message = "server message") {
  return new YDeckApiError({ code, message, status, details });
}

const closed = (): BusinessHours => agentSetupApi.emptyBusinessHours();
const { t, tn } = translator("en");
const known = (key: string) => assert.ok(key in en, `${key} is not in the dictionary`);

/* --- Behaviour ---------------------------------------------------------------- */

test("a behaviour save always carries the revision it was loaded at", async () => {
  // Without it a save from a stale page silently overwrites someone else's edit.
  const calls = captureFetch({});
  await agentSetupApi.updateAgentBehaviour("wsp 1", { tonePreset: "friendly", autoApproveLowRisk: false }, 7);

  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp%201/sales-operator/agent-setup/behaviour");
  assert.equal(calls[0]!.init.method, "PATCH");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { tonePreset: "friendly", autoApproveLowRisk: false, expectedRevision: 7 });
});

test("hours are refused before the server would refuse them, naming the day", () => {
  assert.equal(agentSetupApi.businessHoursIssue(closed()), null, "every day closed is valid");
  assert.equal(agentSetupApi.businessHoursIssue({ ...closed(), mon: [{ from: "09:00", to: "13:00" }, { from: "14:00", to: "18:00" }] }), null);
  // A range may start exactly when the previous one ends.
  assert.equal(agentSetupApi.businessHoursIssue({ ...closed(), mon: [{ from: "09:00", to: "13:00" }, { from: "13:00", to: "18:00" }] }), null);

  assert.deepEqual(agentSetupApi.businessHoursIssue({ ...closed(), tue: [{ from: "18:00", to: "09:00" }] }), { key: "hours.issue.order", day: "tue" });
  assert.deepEqual(agentSetupApi.businessHoursIssue({ ...closed(), wed: [{ from: "09:00", to: "09:00" }] }), { key: "hours.issue.order", day: "wed" });
  assert.deepEqual(agentSetupApi.businessHoursIssue({ ...closed(), thu: [{ from: "", to: "18:00" }] }), { key: "hours.issue.both", day: "thu" });
  assert.deepEqual(
    agentSetupApi.businessHoursIssue({ ...closed(), fri: [{ from: "09:00", to: "14:00" }, { from: "13:00", to: "18:00" }] }),
    { key: "hours.issue.overlap", day: "fri" },
  );
  const tooMany = agentSetupApi.businessHoursIssue({
    ...closed(),
    sat: [{ from: "08:00", to: "09:00" }, { from: "10:00", to: "11:00" }, { from: "12:00", to: "13:00" }, { from: "14:00", to: "15:00" }],
  })!;
  assert.deepEqual(tooMany, { key: "hours.issue.max", day: "sat" });
  assert.equal(t(tooMany.key, { day: t("hours.day.sat"), max: agentSetupApi.MAX_INTERVALS_PER_DAY }), "Saturday can have at most 3 time ranges.");
});

test("a refused text names the field, the language and the rule", () => {
  const error = apiError("PERSONA_SETTING_INVALID", 422, {
    issues: [
      { field: "holdingMessage.texts", language: "ru", reason: "mentions_handover" },
      { field: "holdingMessage.personTexts", language: "uz-Cyrl", reason: "claims_to_be_human" },
      { field: "outOfHoursResponse", language: "zz", reason: "something_new" },
    ],
  });
  assert.deepEqual(agentSetupApi.personaIssues(error), [
    { field: "persona.field.texts", language: "common.language.ru", reason: "handover" },
    { field: "persona.field.personTexts", language: "common.language.uzCyrl", reason: "human" },
    { field: "persona.field.outOfHours", language: null, reason: "other" },
  ]);
  // Anything else is not a persona error and yields nothing to list.
  assert.deepEqual(agentSetupApi.personaIssues(apiError("CONFIGURATION_REVISION_CONFLICT", 409)), []);
  assert.deepEqual(agentSetupApi.personaIssues(apiError("PERSONA_SETTING_INVALID", 422)), []);
  assert.deepEqual(agentSetupApi.personaIssues(new Error("network")), []);
});

/* --- Readiness: four steps, the rest optional --------------------------------- */

const step = (key: string, done: boolean, detail: ReadinessItem["detail"]): ReadinessItem => ({ key, done, weight: 25, action: "x", required: true, detail });
const say = (item: ReadinessItem, channelConnected = true) => {
  const view = agentSetupApi.readinessStepView(item, { channelConnected })!;
  return { ...view, said: "plural" in view.text ? tn(view.text.plural, view.text.count) : t(view.text.key, view.text.params) };
};

test("connecting a channel is a link to another page until it is done", () => {
  const todo = say(step("channel_connected", false, { connected: 0 }), false);
  assert.deepEqual({ target: todo.target, actionable: todo.actionable, said: todo.said }, { target: { href: "/sales-operator/channels" }, actionable: true, said: "Your agent answers customers on a connected channel." });
  assert.equal(say(step("channel_connected", true, { connected: 2 })).said, "2 channels connected.");
});

test("learning is the agent's own work: a bar, and no action while it runs", () => {
  const learning = say(step("learning_done", false, { sourcesRead: 0, sourcesReading: 1, state: "learning", progress: 60 }));
  assert.deepEqual({ progress: learning.progress, actionable: learning.actionable, said: learning.said }, { progress: 60, actionable: false, said: "Reading your profile and messages…" });

  // Nothing has started and there is a channel: the one time "Start learning" is offered.
  const idle = say(step("learning_done", false, { sourcesRead: 0, sourcesReading: 0, state: "not_started", progress: 0 }));
  assert.deepEqual({ actionable: idle.actionable, progress: idle.progress }, { actionable: true, progress: 0 });
  // No channel yet: there is nothing to learn from, so nothing to press.
  const noChannel = say(step("learning_done", false, { sourcesRead: 0, sourcesReading: 0, state: "not_started", progress: 0 }), false);
  assert.deepEqual({ actionable: noChannel.actionable, said: noChannel.said }, { actionable: false, said: "It starts by itself when a channel connects." });

  assert.equal(say(step("learning_done", true, { sourcesRead: 1, sourcesReading: 0, state: "done", progress: 100 })).said, "It has read 1 source.");
  assert.equal(say(step("learning_done", true, { sourcesRead: 4, sourcesReading: 1, state: "learning_more", progress: 100 })).said, "It has read 4, and is reading more…");
  // A progress the server got wrong never draws a bar outside its track.
  assert.equal(say(step("learning_done", false, { state: "learning", progress: 400 })).progress, 100);
});

test("a source nothing was learned from is shown, and reading it again is offered", () => {
  const failed = say(step("learning_done", false, { sourcesRead: 0, sourcesReading: 0, sourcesFailed: 1, state: "failed", progress: 0 }));
  assert.deepEqual({ actionable: failed.actionable, said: failed.said }, { actionable: true, said: "It could not learn anything from what you added. Read it again, or add another file." });

  const source = (companyExtraction: { status: string; factCount: number; errorCode: string | null } | null, extra: Record<string, unknown> = {}) => ({
    state: "ready", extractionStatus: "ready", approvalStatus: "approved", activeState: "active",
    companyExtraction: companyExtraction ? { ...companyExtraction, completedAt: null } : null, ...extra,
  }) as unknown as Parameters<typeof knowledgeApi.sourceStatus>[0];
  const learned = source({ status: "ready", factCount: 7, errorCode: null });
  const modelFailed = source({ status: "failed", factCount: 0, errorCode: "PROVIDER_UNAVAILABLE" });
  const nothingFound = source({ status: "ready", factCount: 0, errorCode: null });
  const noCredits = source({ status: "failed", factCount: 0, errorCode: "CREDITS_EXHAUSTED" });
  assert.deepEqual(knowledgeApi.sourceStatus(learned), { label: "knowledge.status.inUse", tone: "ok" });
  assert.deepEqual(knowledgeApi.sourceStatus(modelFailed), { label: "knowledge.status.learnFailed", tone: "crit" }, "a reading error is an error, not nothing found");
  assert.deepEqual(knowledgeApi.sourceStatus(nothingFound), { label: "knowledge.status.notLearned", tone: "warn" });
  assert.deepEqual(knowledgeApi.sourceStatus(noCredits), { label: "knowledge.status.noCredits", tone: "warn" });
  assert.deepEqual(knowledgeApi.sourceStatus(source({ status: "processing", factCount: 0, errorCode: null })), { label: "knowledge.status.processing", tone: "idle" });
  assert.deepEqual([learned, modelFailed, nothingFound, noCredits].map(knowledgeApi.needsReadAgain), [false, true, true, false]);
  assert.equal(knowledgeApi.needsReadAgain(source({ status: "failed", factCount: 0, errorCode: "X" }, { activeState: "disabled" })), false, "a disabled source is not offered");
  assert.deepEqual([learned, modelFailed, nothingFound, noCredits].map(knowledgeApi.learningFailed), [false, true, false, false]);
  assert.equal(knowledgeApi.learningFailureKey("LLM_EMPTY_RESPONSE"), "knowledge.failure.modelAnswer");
  assert.equal(knowledgeApi.learningFailureKey("COMPANY_KNOWLEDGE_MODEL_OUTPUT_INVALID"), "knowledge.failure.modelAnswer");
  assert.equal(knowledgeApi.learningFailureKey("COMPANY_KNOWLEDGE_EXTRACTION_FAILED"), "knowledge.failure.modelUnavailable");
  assert.equal(knowledgeApi.learningFailureKey(null), "knowledge.failure.modelUnavailable");
});

test("a long source learned in the background shows the part it reads, its facts, and the parts that failed", async () => {
  const background = (progress: { partsTotal: number; partsDone: number; failedParts: { index: number; errorCode: string }[] }, status = "processing", factCount = 4) => ({
    state: "ready", extractionStatus: "ready", approvalStatus: "approved", activeState: "active",
    companyExtraction: { status, factCount, errorCode: null, completedAt: null, progress },
  }) as unknown as Parameters<typeof knowledgeApi.learningProgress>[0];

  const reading = background({ partsTotal: 5, partsDone: 1, failedParts: [] });
  assert.equal(knowledgeApi.learningInBackground(reading), true);
  assert.deepEqual(knowledgeApi.learningProgress(reading), { part: 2, total: 5, facts: 4 });
  assert.equal(
    `${t("knowledge.progress.reading", { part: 2, total: 5 })} · ${t("knowledge.progress.facts", { count: 4 })}`,
    "Reading part 2 of 5 · Facts found: 4",
  );
  // The part shown never runs past the last one while the last part is read.
  assert.deepEqual(knowledgeApi.learningProgress(background({ partsTotal: 3, partsDone: 3, failedParts: [] })), { part: 3, total: 3, facts: 4 });

  // Once it settles there is no "reading", but a failed part stays, with why, and can be tried again.
  const settled = background({ partsTotal: 3, partsDone: 3, failedParts: [{ index: 2, errorCode: "CREDITS_EXHAUSTED" }, { index: 0, errorCode: "LLM_EMPTY_RESPONSE" }] }, "ready");
  assert.equal(knowledgeApi.learningInBackground(settled), false);
  assert.equal(knowledgeApi.learningProgress(settled), null);
  assert.deepEqual(knowledgeApi.failedLearningParts(settled), [
    { index: 0, part: 1, reason: "knowledge.failure.modelAnswer" },
    { index: 2, part: 3, reason: "knowledge.failure.noCredits" },
  ]);
  assert.equal(t("knowledge.part.failed", { part: 3, reason: t("knowledge.failure.noCredits") }), "Part 3 couldn’t be read: your credits ran out.");
  assert.equal(knowledgeApi.learningFailureKey("LEARNING_INTERRUPTED"), "knowledge.failure.interrupted");
  assert.equal(knowledgeApi.learningFailureKey("LLM_TRUNCATED_RESPONSE"), "knowledge.failure.modelAnswer");

  // A source read in one go has no parts to show.
  const inline = { companyExtraction: { status: "processing", factCount: 0, errorCode: null, completedAt: null, progress: null } } as unknown as Parameters<typeof knowledgeApi.learningProgress>[0];
  assert.equal(knowledgeApi.learningInBackground(inline), false);
  assert.deepEqual(knowledgeApi.failedLearningParts(inline), []);

  const calls = captureFetch({ id: "src 1" });
  await knowledgeApi.retryKnowledgePart("wsp 1", "src 1", 2);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/knowledge\/src%201\/parts\/2\/retry$/);
  assert.equal(calls[0].init.method, "POST");
});

test("money facts are counted down, and nothing to confirm yet is not an action", () => {
  const eight = say(step("money_facts_confirmed", false, { toConfirm: 8 }));
  assert.deepEqual({ said: eight.said, actionable: eight.actionable, target: eight.target }, { said: "8 to confirm", actionable: true, target: { section: "knowledge", field: "knowledge-confirm" } });
  // Before the agent has read anything the step is not done, and there is nothing to press either.
  const nothing = say(step("money_facts_confirmed", false, { toConfirm: 0 }));
  assert.deepEqual({ actionable: nothing.actionable, said: nothing.said }, { actionable: false, said: "Once the agent has learned, anything about money waits here for you." });
  assert.equal(say(step("money_facts_confirmed", true, { toConfirm: 0 })).said, "Everything about money is confirmed.");
});

test("trying the agent opens the chat, not a section of the page", () => {
  const tested = say(step("tested", false, { sent: 1, needed: 3 }));
  assert.deepEqual({ target: tested.target, said: tested.said }, { target: { chat: true }, said: "1 of 3 test messages sent." });
  // A count past the need never reads "5 of 3".
  assert.equal(say(step("tested", false, { sent: 5, needed: 3 })).said, "3 of 3 test messages sent.");
});

test("the holding message is not a required step any more, and a step the console does not know is not shown", () => {
  assert.equal(agentSetupApi.readinessStepView(step("holding_message_set", false, {}), { channelConnected: true }), null);
  assert.equal(agentSetupApi.readinessStepView(step("something_new", false, {}), { channelConnected: true }), null);
  // It is optional now, with somewhere to adjust it.
  assert.deepEqual(Object.keys(agentSetupApi.OPTIONAL_TARGET), ["tone", "business_basics", "holding_message"]);
  for (const entry of Object.values(agentSetupApi.OPTIONAL_TARGET)) known(entry.label);
});

/* --- The test conversation ----------------------------------------------------- */

test("a test message carries the session and the language, and leaves out what it does not have", async () => {
  const calls = captureFetch({ sessionId: "s-1" });
  await agentSetupApi.testAgent("wsp_1", { message: "How much?" });
  await agentSetupApi.testAgent("wsp_1", { message: "And in blue?", sessionId: "5f0d1c9e-0000-4000-8000-000000000001", customerLanguage: "uz-Cyrl" });
  await agentSetupApi.testAgent("wsp_1", { message: "Hi", sessionId: null, customerLanguage: "auto" });

  // The body is strict on the server: a null session id would be a 400.
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { message: "How much?" });
  assert.deepEqual(JSON.parse(String(calls[1]!.init.body)), { message: "And in blue?", sessionId: "5f0d1c9e-0000-4000-8000-000000000001", customerLanguage: "uz-Cyrl" });
  assert.deepEqual(JSON.parse(String(calls[2]!.init.body)), { message: "Hi", customerLanguage: "auto" });
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp_1/sales-operator/agent-setup/test");
});

test("a new conversation forgets the old one on the server", async () => {
  const calls = captureFetch(null);
  await agentSetupApi.resetAgentTest("wsp_1", "5f0d1c9e-0000-4000-8000-000000000001");
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp_1/sales-operator/agent-setup/test/5f0d1c9e-0000-4000-8000-000000000001");
  assert.equal(calls[0]!.init.method, "DELETE");
});

test("a failed test says why, in the console's words when it has them and the server's when it does not", () => {
  assert.deepEqual(
    agentSetupApi.testFailure(apiError("TEST_CHAT_LIMIT_REACHED", 429, { limit: 50, used: 50, resetsAt: "2026-10-13T00:00:00.000Z" })),
    { kind: "limit", limit: 50, resetsAt: "2026-10-13T00:00:00.000Z" },
  );
  assert.deepEqual(agentSetupApi.testFailure(apiError("TEST_CHAT_LIMIT_REACHED", 429)), { kind: "limit", limit: null, resetsAt: null });

  // No model on the server is not something to retry; a model that did not answer is.
  assert.deepEqual(agentSetupApi.testFailure(apiError("MODEL_NOT_CONFIGURED", 503, { retryable: false })), { kind: "known", key: "chat.error.MODEL_NOT_CONFIGURED", retryable: false });
  assert.deepEqual(agentSetupApi.testFailure(apiError("MODEL_UNAVAILABLE", 503, { retryable: true })), { kind: "known", key: "chat.error.MODEL_UNAVAILABLE", retryable: true });
  assert.deepEqual(agentSetupApi.testFailure(apiError("NO_KNOWLEDGE_YET", 409, { retryable: false })), { kind: "known", key: "chat.error.NO_KNOWLEDGE_YET", retryable: false });
  assert.deepEqual(agentSetupApi.testFailure(apiError("FORBIDDEN", 403)), { kind: "known", key: "chat.error.forbidden", retryable: false });

  // A code the console has no words for: the server's own sentence, never a raw code.
  assert.deepEqual(
    agentSetupApi.testFailure(apiError("SOMETHING_NEW", 500, { retryable: true }, "The agent is being updated. Try again in a minute.")),
    { kind: "server", message: "The agent is being updated. Try again in a minute.", retryable: true },
  );
  assert.deepEqual(agentSetupApi.testFailure(new Error("network")), { kind: "unknown" });
});

test("why the team would be notified is said in the console's words", () => {
  assert.equal(t(agentSetupApi.flagReasonKey("complaint")), "complaint");
  assert.equal(t(agentSetupApi.flagReasonKey("no_approved_answer")), "no approved answer");
  assert.equal(agentSetupApi.flagReasonKey("a_reason_added_later"), "chat.reason.other");
  assert.equal(t("chat.flagged", { reason: t(agentSetupApi.flagReasonKey("complaint")) }), "Your team would be notified: complaint");
});

/* --- Knowledge ---------------------------------------------------------------- */

const fact = (id: string, overrides: Partial<KnowledgeFact>): KnowledgeFact => ({
  id, sourceId: "src_1", sourceType: "instagram", category: "contact", key: id, value: id, confidence: 0.9, status: "proposed",
  topic: null, risk: "low", approvedBy: null, autoApprovalRule: null, approvedAt: null, updatedAt: null, ...overrides,
});

test("facts are shown in three groups: money to confirm, approved by the rule, and the rest", () => {
  const groups = knowledgeApi.groupFacts([
    fact("price", { risk: "money", category: "pricing" }),
    fact("address", { status: "approved", approvedBy: "auto", autoApprovalRule: "low_risk:contact" }),
    fact("tone", { risk: "other", category: "brand_voice" }),
    fact("unsure-phone", { risk: "low" }),
    // Settled by a person: not listed anywhere.
    fact("confirmed-price", { risk: "money", status: "approved", approvedBy: "person" }),
    fact("rejected", { risk: "money", status: "rejected" }),
    fact("old-approved", { status: "approved", approvedBy: null }),
  ]);
  assert.deepEqual(groups.toConfirm.map((entry) => entry.id), ["price"]);
  assert.deepEqual(groups.auto.map((entry) => entry.id), ["address"]);
  assert.deepEqual(groups.other.map((entry) => entry.id), ["tone", "unsure-phone"]);
});

test("each fact action goes to its own route", async () => {
  const calls = captureFetch({});
  await knowledgeApi.approveKnowledgeFact("wsp_1", "f1");
  await knowledgeApi.rejectKnowledgeFact("wsp_1", "f1");
  await knowledgeApi.undoAutoApproval("wsp_1", "f1");
  await knowledgeApi.editKnowledgeFact("wsp_1", "f1", "Delivery costs 25 000 UZS");
  const base = "/api/v1/workspaces/wsp_1/sales-operator/company-knowledge/facts/f1";
  assert.deepEqual(calls.map((call) => `${call.init.method} ${call.url}`), [`POST ${base}/approve`, `POST ${base}/reject`, `POST ${base}/undo-auto-approval`, `PATCH ${base}`]);
  assert.deepEqual(JSON.parse(String(calls[3]!.init.body)), { value: "Delivery costs 25 000 UZS" });
});

test("a fact says what it is about, the topic before the category", () => {
  assert.equal(knowledgeApi.factGroupKey({ category: "key_fact", topic: "delivery_area" }), "knowledge.group.delivery");
  assert.equal(knowledgeApi.factGroupKey({ category: "pricing", topic: null }), "knowledge.group.prices");
  assert.equal(knowledgeApi.factGroupKey({ category: "a_category_added_later", topic: null }), "knowledge.group.other");
  assert.equal(knowledgeApi.displayGroupKey("hours_contacts"), "knowledge.group.hours_contacts");
  assert.equal(knowledgeApi.displayGroupKey("a_group_added_later"), "knowledge.group.other");
});

test("a learned question and answer is labelled as one, not as Other", () => {
  assert.equal(knowledgeApi.factGroupKey({ category: "key_fact", topic: "faqs" }), "knowledge.group.questions");
  assert.equal(knowledgeApi.factGroupKey({ category: "faq_topic", topic: "faqs" }), "knowledge.group.questions");
  assert.equal(knowledgeApi.factGroupKey({ category: "key_fact", topic: "booking" }), "knowledge.group.booking");
  assert.equal(knowledgeApi.factGroupKey({ category: "key_fact", topic: "prices" }), "knowledge.group.prices");
});

test("Confirm all sends exactly the facts the window listed", async () => {
  const calls = captureFetch({ approved: ["f1", "f2"], skipped: [] });
  const result = await knowledgeApi.confirmKnowledgeFacts("wsp_1", ["f1", "f2"]);
  assert.equal(calls.length, 1);
  assert.match(calls[0]!.url, /\/api\/v1\/workspaces\/wsp_1\/sales-operator\/company-knowledge\/facts\/confirm-many$/u);
  assert.equal(calls[0]!.init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { factIds: ["f1", "f2"] });
  assert.deepEqual(result.approved, ["f1", "f2"]);
  const plural = translator("en");
  assert.equal(plural.tn("knowledge.confirm.all.action", 5), "Confirm 5 facts");
  assert.equal(plural.tn("knowledge.confirm.all.done", 1), "Confirmed 1 fact. Your agent now uses it.");
});

test("every kind of learned fact has a label of its own, not Other", () => {
  for (const category of ["company_name", "industry", "description", "target_customer", "value_proposition", "market", "language", "integration"]) {
    assert.equal(knowledgeApi.factGroupKey({ category, topic: null }), "knowledge.group.company", category);
  }
  assert.equal(knowledgeApi.factGroupKey({ category: "brand_voice", topic: null }), "knowledge.group.selling");
  assert.equal(knowledgeApi.factGroupKey({ category: "sales_instruction", topic: null }), "knowledge.group.selling");
  assert.equal(knowledgeApi.factGroupKey({ category: "non_offer", topic: null }), "knowledge.group.products");
  assert.equal(knowledgeApi.factGroupKey({ category: "market", topic: "delivery_area" }), "knowledge.group.delivery", "the topic says more");
});

test("Reject all sends exactly the facts the window listed", async () => {
  const calls = captureFetch({ rejected: ["f1", "f2"], skipped: [{ factId: "f3", reason: "not_proposed" }] });
  const result = await knowledgeApi.rejectKnowledgeFacts("wsp_1", ["f1", "f2", "f3"]);
  assert.equal(calls.length, 1);
  assert.match(calls[0]!.url, /\/api\/v1\/workspaces\/wsp_1\/sales-operator\/company-knowledge\/facts\/reject-many$/u);
  assert.equal(calls[0]!.init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { factIds: ["f1", "f2", "f3"] });
  assert.deepEqual(result.rejected, ["f1", "f2"]);
  const en = translator("en");
  assert.equal(en.tn("knowledge.other.all.reject.action", 19), "Reject 19 facts");
  assert.equal(en.tn("knowledge.other.all.approve.done", 1), "Approved 1 fact. Your agent now uses it.");
  assert.equal(en.t("knowledge.facts.showAll", { count: 19 }), "Show all (19)");
  const ru = translator("ru");
  assert.equal(ru.tn("knowledge.other.all.approve.action", 5), "Одобрить 5 фактов");
  assert.equal(ru.tn("knowledge.other.all.reject.done", 2), "Отклонено 2 факта.");
});

test("a file is sent as multipart, without a JSON content type", async () => {
  const calls = captureFetch({ id: "src_1", title: "Prices" });
  const file = new File(["name,price\nSofa,100"], "prices.csv", { type: "text/csv" });
  await knowledgeApi.uploadKnowledgeFile("wsp_1", { file, title: " Prices " });

  const { url, init } = calls[0]!;
  assert.equal(url, "/api/v1/workspaces/wsp_1/sales-operator/knowledge/upload");
  assert.ok(init.body instanceof FormData, "the body must be the form itself, not a JSON string");
  assert.equal((init.body as FormData).get("title"), "Prices");
  assert.equal(((init.body as FormData).get("file") as File).name, "prices.csv");
  // The browser writes the multipart boundary; a Content-Type set here would
  // leave the body unreadable.
  assert.equal(new Headers(init.headers).has("Content-Type"), false);
});

test("a file the server would refuse is refused before it is uploaded", () => {
  assert.equal(knowledgeApi.knowledgeFileIssue({ name: "Prices.XLSX", size: 2048 }), null);
  assert.equal(knowledgeApi.knowledgeFileIssue({ name: "prices.csv", size: 10 * 1024 * 1024 }), null);
  assert.equal(knowledgeApi.knowledgeFileIssue({ name: "prices.xls", size: 2048 }), "knowledge.file.type");
  assert.equal(knowledgeApi.knowledgeFileIssue({ name: "prices.csv", size: 0 }), "knowledge.file.empty");
  assert.equal(knowledgeApi.knowledgeFileIssue({ name: "prices.csv", size: 10 * 1024 * 1024 + 1 }), "knowledge.file.tooLarge");
});

test("an uploaded file is titled from its name, sent as a field of its own", () => {
  // Found against the real server: it read multipart file names as Latin-1,
  // so a Cyrillic file name became the source's title as mojibake.
  assert.equal(knowledgeApi.titleFromFileName("Прайс мебель.xlsx"), "Прайс мебель");
  assert.equal(knowledgeApi.titleFromFileName("price.list.v2.csv"), "price.list.v2");
  assert.equal(knowledgeApi.titleFromFileName(".csv"), ".csv");
  assert.equal(knowledgeApi.titleFromFileName("x".repeat(300) + ".pdf").length, 240);
});

test("a column mapping follows the server's three rules", () => {
  const mapping: KnowledgeTableMapping = { hasHeader: true, name: 0, code: null, price: 1, currency: null, unit: null, description: null };
  assert.equal(knowledgeApi.tableMappingIssue(mapping, 3), null);
  assert.equal(knowledgeApi.tableMappingIssue({ ...mapping, name: null, code: 2 }, 3), null);
  assert.equal(knowledgeApi.tableMappingIssue({ ...mapping, name: null }, 3), "knowledge.table.issue.nameOrCode");
  assert.equal(knowledgeApi.tableMappingIssue({ ...mapping, price: 0 }, 3), "knowledge.table.issue.twice");
  assert.equal(knowledgeApi.tableMappingIssue({ ...mapping, price: 3 }, 3), "knowledge.table.issue.missing");
});

test("a source says what it is and what state it is in", () => {
  assert.equal(knowledgeApi.isTableSource({ sourceFormat: "csv" }), true);
  assert.equal(knowledgeApi.isTableSource({ sourceFormat: "pdf" }), false);
  assert.equal(knowledgeApi.sourceKindKey({ sourceType: "file", sourceFormat: "xlsx" }), "knowledge.kind.spreadsheet");
  assert.equal(knowledgeApi.sourceKindKey({ sourceType: "qa", sourceFormat: "qa" }), "knowledge.kind.qa");
  // A type added on the server later shows its own code rather than nothing.
  assert.equal(knowledgeApi.sourceKindKey({ sourceType: "voice_note", sourceFormat: "ogg" }), null);
});

test("the follow-up report says what happened to waiting customers, or nothing", () => {
  const report = (overrides: Partial<WaitingCustomersFollowUp> = {}): WaitingCustomersFollowUp => ({
    checked: 0, sent: 0, answered: [], outsideWindow: [], stillWaiting: [], notChecked: 0, jobId: null, ...overrides,
  });
  const lines = (followUp: WaitingCustomersFollowUp | undefined) => knowledgeApi.followUpLines(followUp).map((line) => ("plural" in line ? tn(line.plural, line.count) : t(line.key, { count: line.count })));

  // Nobody was waiting: approving a source must not announce "0 customers".
  assert.deepEqual(lines(report()), []);
  assert.deepEqual(lines(undefined), []);
  assert.deepEqual(lines(report({ answered: ["c1"] })), ["Sales Agent answered 1 waiting customer."]);

  const full = lines(report({ answered: ["c1", "c2"], outsideWindow: ["c3"], stillWaiting: ["c4", "c5"], notChecked: 12, jobId: "job_1" }));
  assert.equal(full.length, 4);
  assert.match(full[0]!, /answered 2 waiting customers/);
  assert.match(full[1]!, /1 could not be messaged because the 24-hour window has closed/);
  assert.match(full[2]!, /2 are still waiting/);
  assert.match(full[3]!, /12 more are being checked in the background/);
});

/* --- Conversations and leads ---------------------------------------------------- */

test("not-spam posts to its own action with the revision", async () => {
  const calls = captureFetch({});
  await setConversationState("wsp_1", "conv_1", "not-spam", 4);
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp_1/sales-operator/conversations/conv_1/not-spam");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { expectedRevision: 4 });
});

test("an automatic message is labelled by its purpose, never by reading its text", () => {
  assert.equal(automaticPurposeKey({ actor: "ai_agent", purpose: "holding_message" }), "conv.purpose.holding_message");
  assert.equal(automaticPurposeKey({ actor: "ai_agent", purpose: "will_buy_check_in" }), "conv.purpose.will_buy_check_in");
  assert.equal(automaticPurposeKey({ actor: "ai_agent", purpose: "follow_up" }), "conv.purpose.follow_up");
  // An ordinary reply is labelled by its author, as is a purpose the console does not know yet.
  assert.equal(automaticPurposeKey({ actor: "ai_agent", purpose: "agent_reply" }), null);
  assert.equal(automaticPurposeKey({ actor: "ai_agent", purpose: "a_purpose_added_later" }), null);
  assert.equal(automaticPurposeKey({ actor: "ai_agent", purpose: null }), null);
  assert.equal(automaticPurposeKey({ actor: "human_manager", purpose: "holding_message" }), null);
});

test("only the intents the agent acts on are named", () => {
  assert.equal(intentKey("purchase_statement"), "conv.intent.purchase_statement");
  assert.equal(intentKey("spam"), "conv.intent.spam");
  // Free-text intents can change on the server; they are hidden, not shown raw.
  assert.equal(intentKey("pricing_question"), null);
  assert.equal(intentKey(null), null);
});

test("ready to buy comes from the agent's tag alone", () => {
  assert.equal(isReadyToBuy({ tags: ["ready_to_buy"] }), true);
  assert.equal(isReadyToBuy({ tags: ["other"] }), false);
  // Rows from a server that predates tags have no field at all.
  assert.equal(isReadyToBuy({}), false);
});

test("a lost reason is shown only for a lost lead with a stated reason", () => {
  assert.equal(lostReasonKey({ status: "lost", lostReason: "bought_elsewhere" }), "leads.lost.bought_elsewhere");
  assert.equal(lostReasonKey({ status: "lost", lostReason: "no_longer_needed" }), "leads.lost.no_longer_needed");
  // The agent could not tell why: there is nothing worth printing.
  assert.equal(lostReasonKey({ status: "lost", lostReason: "not_stated" }), null);
  assert.equal(lostReasonKey({ status: "lost", lostReason: null }), null);
  // A reason left behind on a lead that was reopened must not follow it.
  assert.equal(lostReasonKey({ status: "qualified", lostReason: "bought_elsewhere" }), null);
});

test("lead statuses and the agent's fixed lines have words; anything else keeps its own", () => {
  for (const status of ["new", "engaged", "qualifying", "qualified", "handed_off", "appointment_booked", "negotiation", "converted", "lost", "spam", "blocked"]) {
    known(leadStatusKey(status)!);
  }
  assert.equal(leadStatusKey("a_status_added_later"), null);
  assert.equal(nextActionKey({ nextAction: "x", nextActionCode: "customer_complained", nextActionSetBy: "agent" }), "leads.next.complained");
  // It quotes the customer's own question: translated, it would lose the only part that matters.
  assert.equal(nextActionKey({ nextAction: "Answer: “Is it washable?”", nextActionCode: "answer_customer_question", nextActionSetBy: "agent" }), null);
  // A person's own line is never replaced.
  assert.equal(nextActionKey({ nextAction: "Call on Monday", nextActionCode: "customer_complained", nextActionSetBy: "person" }), null);
});

/* --- Credits ------------------------------------------------------------------ */

test("credits are shown to customers only when charged, and in audit to staff alone", () => {
  // Enforcement: the customer is paying, so they see it.
  assert.equal(creditsApi.creditsPanelVisible({ mode: "enforce" }), true);
  // Audit: would-be figures read as a bill. Staff only, on the server's word.
  assert.equal(creditsApi.creditsPanelVisible({ mode: "audit", viewerIsInternal: true }), true);
  assert.equal(creditsApi.creditsPanelVisible({ mode: "audit", viewerIsInternal: false }), false);
  // A server that does not say is not saying yes: an owner is not staff.
  assert.equal(creditsApi.creditsPanelVisible({ mode: "audit" }), false);
  assert.equal(creditsApi.creditsPanelVisible({ mode: "off", viewerIsInternal: true }), false);
  assert.equal(creditsApi.creditsPanelVisible(null), false);
});

test("usage is listed by purpose, largest first, without the unused ones", () => {
  const rows = creditsApi.usageByPurpose({
    from: "", to: "", groupBy: "purpose", timezone: "UTC", basis: "would_be", series: [],
    totals: {
      credits: 25, count: 22,
      byPurpose: {
        operator_talk: { credits: 5, count: 1 },
        agent_reply: { credits: 20, count: 20 },
        agent_draft: { credits: 0, count: 1 },
        daily_report: { credits: 0, count: 0 },
      },
    },
  });
  assert.deepEqual(rows.map((row) => row.purpose), ["agent_reply", "operator_talk", "agent_draft"]);
  assert.deepEqual(creditsApi.usageByPurpose(null), []);
});

test("credit purposes, ledger entries and warnings have words", () => {
  assert.equal(t(creditsApi.creditPurposeKey("agent_reply")), "Replies to customers");
  assert.equal(creditsApi.creditPurposeKey("some_new_thing"), "credits.purpose.other");
  assert.equal(creditsApi.creditPurposeKey(null), "credits.purpose.other");
  assert.equal(t(creditsApi.ledgerEntryKey({ type: "consume", purpose: "operator_talk" })), "Questions to Sales Operator");
  assert.equal(t(creditsApi.ledgerEntryKey({ type: "grant_plan", purpose: null })), "Plan allowance");
  assert.equal(creditsApi.creditWarningKey(null), null);
  assert.equal(creditsApi.creditWarningKey({ type: "exhausted", severity: "critical", messageKey: "credits.warning.exhausted" }), "credits.warning.exhausted");
  assert.equal(creditsApi.creditWarningKey({ type: "unknown_later", severity: "info", messageKey: "x" }), "credits.warning.other");
});

test("the usage request asks for the grouping it shows", async () => {
  const calls = captureFetch({});
  await creditsApi.getCreditUsage("wsp_1", { groupBy: "purpose" });
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp_1/credits/usage?groupBy=purpose");
});

/* --- Questions customers asked ---------------------------------------------- */

const question = (id: string, extra: Partial<knowledgeApi.CustomerQuestion> = {}): knowledgeApi.CustomerQuestion => ({
  id, kind: "customer_question", topic: "products_services", text: `Question ${id}`, status: "pending", parentQuestionId: null, askedCount: 1, createdAt: "2026-12-14T10:00:00Z", ...extra,
});

test("customer questions: most asked first, then newest, each follow-up under its question", () => {
  const ordered = knowledgeApi.orderCustomerQuestions([
    question("old", { createdAt: "2026-12-01T10:00:00Z" }),
    question("follow", { kind: "follow_up", parentQuestionId: "popular" }),
    question("popular", { askedCount: 4 }),
    question("new", { createdAt: "2026-12-15T10:00:00Z" }),
    question("orphan", { kind: "follow_up", parentQuestionId: "answered-earlier", createdAt: "2026-12-10T10:00:00Z" }),
  ]);
  assert.deepEqual(ordered.map((entry) => entry.id), ["popular", "follow", "new", "orphan", "old"]);
});

test("customer questions are fetched pending, both kinds, and answered with the owner's words", async () => {
  const calls = captureFetch({ questions: [question("q1")] });
  const listed = await knowledgeApi.listCustomerQuestions("wsp_1");
  assert.deepEqual(calls.map((call) => call.url).sort(), [
    "/api/v1/workspaces/wsp_1/sales-operator/knowledge-interview/questions?status=pending&kind=customer_question&limit=50",
    "/api/v1/workspaces/wsp_1/sales-operator/knowledge-interview/questions?status=pending&kind=follow_up&limit=50",
  ]);
  assert.equal(listed.length, 2);
  const answer = captureFetch({ question: question("q1"), followUps: [], facts: [] });
  await knowledgeApi.answerCustomerQuestion("wsp_1", "q1", "Yes, installation is included.", "answer:q1:1");
  assert.equal(answer[0]!.url, "/api/v1/workspaces/wsp_1/sales-operator/knowledge-interview/questions/q1/answer");
  assert.deepEqual(JSON.parse(String(answer[0]!.init?.body)), { text: "Yes, installation is included.", idempotencyKey: "answer:q1:1" });
  const skip = captureFetch({ question: question("q1"), followUps: [], facts: [] });
  await knowledgeApi.skipCustomerQuestion("wsp_1", "q1");
  assert.deepEqual(JSON.parse(String(skip[0]!.init?.body)), { skip: true });
});

test("an answer says what the agent now uses and what still waits for the owner", () => {
  assert.deepEqual(knowledgeApi.answerOutcome({
    facts: [
      { id: "f1", text: "Installation included", status: "approved", category: "service" },
      { id: "f2", text: "Dryer: 45 000 000 UZS", status: "proposed", category: "pricing" },
    ],
    followUps: [],
  }), { using: 1, waiting: 1, followUp: false });
  assert.deepEqual(knowledgeApi.answerOutcome({ facts: [], followUps: [question("f", { kind: "follow_up" })] }), { using: 0, waiting: 0, followUp: true });
});

test("every question word has an English text, with both plural forms", () => {
  for (const key of ["questions.title", "questions.hint", "questions.empty", "questions.answer", "questions.skip", "questions.result.learned", "questions.result.nothing", "questions.result.followUp", "questions.count.one", "questions.count.other", "questions.asked.one", "questions.asked.other", "questions.result.waiting.one", "questions.result.waiting.other"] as const) {
    assert.ok(en[key], key);
  }
});

/* ------------------------------------------------------------------ settings from company knowledge */

const WEEK_9_TO_6: BusinessHours = {
  mon: [{ from: "09:00", to: "18:00" }], tue: [{ from: "09:00", to: "18:00" }], wed: [{ from: "09:00", to: "18:00" }],
  thu: [{ from: "09:00", to: "18:00" }], fri: [{ from: "09:00", to: "18:00" }], sat: [], sun: [],
};

function behaviourWith(overrides: Partial<agentSetupApi.AgentBehaviour>): agentSetupApi.AgentBehaviour {
  return {
    replyLanguages: ["uz", "ru"],
    timezone: null,
    businessHours: null,
    hoursNote: "",
    hoursChangedElsewhere: false,
    companyName: "Company",
    contactDetails: "",
    fromSources: {
      companyName: "SmartGrain Woods",
      contactDetails: "+998 90 000 00 00",
      replyLanguages: ["uz", "ru"],
      businessHours: WEEK_9_TO_6,
      hoursText: "Mon-Fri 9:00-18:00",
      timezone: "Asia/Samarkand",
    },
    ...overrides,
  } as agentSetupApi.AgentBehaviour;
}

test("empty settings are suggested from the company knowledge, and Use all fills only those", () => {
  const suggestions = agentSetupApi.settingSuggestions(behaviourWith({}), "Asia/Tashkent");
  assert.deepEqual(suggestions.companyName, { state: "empty", value: "SmartGrain Woods" }, "the starting name counts as empty");
  assert.deepEqual(suggestions.contactDetails, { state: "empty", value: "+998 90 000 00 00" });
  assert.equal(suggestions.replyLanguages, null, "the same languages: nothing to say");
  assert.deepEqual(suggestions.businessHours, { state: "empty", value: WEEK_9_TO_6 });
  assert.deepEqual(suggestions.timezone, { state: "empty", value: "Asia/Samarkand" });
  assert.deepEqual(agentSetupApi.useAllSuggestionsPatch(suggestions), {
    companyName: "SmartGrain Woods",
    contactDetails: "+998 90 000 00 00",
    businessHours: WEEK_9_TO_6,
    timezone: "Asia/Samarkand",
  });
});

test("a week with every day closed is not set, so the sources' hours are offered", () => {
  const closed: BusinessHours = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
  assert.equal(agentSetupApi.hasOpenHours(closed), false);
  assert.deepEqual(agentSetupApi.settingSuggestions(behaviourWith({ businessHours: closed }), "Asia/Tashkent").businessHours?.state, "empty");
  // Old free-text hours are the owner's own: the sources are not offered over them.
  assert.equal(agentSetupApi.settingSuggestions(behaviourWith({ hoursNote: "By appointment" }), "Asia/Tashkent").businessHours, null);
});

test("a value the owner set is never replaced: the sources are shown beside it", () => {
  const own = behaviourWith({
    companyName: "SmartGrain",
    contactDetails: "@smartgrain",
    replyLanguages: ["ru"],
    businessHours: { ...WEEK_9_TO_6, sat: [{ from: "10:00", to: "15:00" }] },
    timezone: "Asia/Tashkent",
  });
  const suggestions = agentSetupApi.settingSuggestions(own, "Asia/Tashkent");
  assert.deepEqual(suggestions.companyName, { state: "differs", value: "SmartGrain Woods" });
  assert.deepEqual(suggestions.contactDetails, { state: "differs", value: "+998 90 000 00 00" });
  assert.deepEqual(suggestions.replyLanguages, { state: "differs", value: ["uz", "ru"] });
  assert.equal(suggestions.businessHours?.state, "differs");
  assert.equal(suggestions.timezone, null);
  assert.deepEqual(agentSetupApi.useAllSuggestionsPatch(suggestions), {}, "Use all changes nothing the owner set");

  const same = agentSetupApi.settingSuggestions(behaviourWith({ companyName: "smartgrain woods ", businessHours: WEEK_9_TO_6, timezone: "Asia/Tashkent" }), "Asia/Tashkent");
  assert.equal(same.companyName, null, "case and spaces do not make a difference");
  assert.equal(same.businessHours, null);
});

test("an older server without suggestions offers only the time zone, as before", () => {
  const old = behaviourWith({ fromSources: undefined, companyName: undefined, contactDetails: undefined });
  const suggestions = agentSetupApi.settingSuggestions(old, "Asia/Tashkent");
  assert.deepEqual(suggestions, { companyName: null, contactDetails: null, replyLanguages: null, businessHours: null, timezone: { state: "empty", value: "Asia/Tashkent" } });
  assert.deepEqual(agentSetupApi.hoursSummary(WEEK_9_TO_6).map((entry) => entry.day), ["mon", "tue", "wed", "thu", "fri"]);
});

test("the settings suggestion words exist in every language", () => {
  const { t } = translator("en");
  assert.equal(t("basics.sources.say", { value: "SmartGrain Woods" }), "Your sources say: SmartGrain Woods");
  assert.equal(t("hours.notSet"), en["hours.notSet"]);
});

test("each file says whether it is searched and whether replies read it", () => {
  const base = { search: undefined } as Pick<knowledgeApi.KnowledgeSource, "search">;
  assert.equal(knowledgeApi.searchNote(base), null, "an older server says nothing about search");
  assert.deepEqual(
    knowledgeApi.searchNote({ search: { state: "searchable", passages: 12, usedInReplies: true, offReason: null } }),
    { key: "knowledge.search.inReplies", count: 12 },
  );
  assert.deepEqual(
    knowledgeApi.searchNote({ search: { state: "searchable", passages: 3, usedInReplies: false, offReason: null } }),
    { key: "knowledge.search.notInReplies", count: 3 },
  );
  assert.equal(knowledgeApi.searchNote({ search: { state: "off", passages: 3, usedInReplies: false, offReason: "stopped" } }), null);
});

test("Search your files asks the server for the passages the agent would read", async () => {
  const calls = captureFetch({
    query: "delivery",
    results: [{
      chunkId: "c1",
      sourceId: "s1",
      sourceTitle: "Prices",
      text: "Delivery to Samarkand: 2 days",
      score: 0.9,
      method: "hybrid",
      metadata: { pageNumber: 2, section: null, question: null, sourceFormat: "pdf", sourceType: "file" },
    }],
  });
  const results = await knowledgeApi.searchKnowledgeFiles("ws 1", "  delivery  ");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/workspaces\/ws%201\/sales-operator\/knowledge\/search$/);
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { query: "delivery", topK: 5 });
  assert.equal(results[0].sourceTitle, "Prices");
  assert.deepEqual(knowledgeApi.searchResultPlace(results[0]), { key: "knowledge.search.place.page", value: 2 });
  assert.deepEqual(
    knowledgeApi.searchResultPlace({ metadata: { ...results[0].metadata, question: "Do you deliver?" } }),
    { key: "knowledge.search.place.question", value: "Do you deliver?" },
  );
});
