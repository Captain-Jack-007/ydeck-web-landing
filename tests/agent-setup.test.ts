import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { YDeckApiError, clearApiAccessToken } from "@/src/api/client";
import * as creditsApi from "@/src/api/credits";
import * as agentSetupApi from "@/src/api/sales-operator/agent-setup";
import type { BusinessHours } from "@/src/api/sales-operator/agent-setup";
import { intentLabel, setConversationState } from "@/src/api/sales-operator/conversations";
import * as knowledgeApi from "@/src/api/sales-operator/knowledge";
import type { KnowledgeTableMapping, WaitingCustomersFollowUp } from "@/src/api/sales-operator/knowledge";
import { isReadyToBuy, lostReasonLabel } from "@/src/api/sales-operator/leads";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearApiAccessToken();
});

/** Capture the one request a call makes and answer it with `body`. */
function captureFetch(body: unknown = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

function apiError(code: string, status: number, details?: unknown) {
  return new YDeckApiError({ code, message: "server message", status, details });
}

const closed = (): BusinessHours => agentSetupApi.emptyBusinessHours();

/* --- Behaviour ---------------------------------------------------------------- */

test("a behaviour save always carries the revision it was loaded at", async () => {
  // Without it a save from a stale page silently overwrites someone else's edit.
  const calls = captureFetch({});
  await agentSetupApi.updateAgentBehaviour("wsp 1", { tonePreset: "friendly" }, 7);

  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp%201/sales-operator/agent-setup/behaviour");
  assert.equal(calls[0]!.init.method, "PATCH");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { tonePreset: "friendly", expectedRevision: 7 });
});

test("hours are refused before the server would refuse them, naming the day", () => {
  assert.equal(agentSetupApi.businessHoursIssue(closed()), null, "every day closed is valid");
  assert.equal(
    agentSetupApi.businessHoursIssue({ ...closed(), mon: [{ from: "09:00", to: "13:00" }, { from: "14:00", to: "18:00" }] }),
    null,
  );
  // A range may start exactly when the previous one ends.
  assert.equal(
    agentSetupApi.businessHoursIssue({ ...closed(), mon: [{ from: "09:00", to: "13:00" }, { from: "13:00", to: "18:00" }] }),
    null,
  );

  assert.match(agentSetupApi.businessHoursIssue({ ...closed(), tue: [{ from: "18:00", to: "09:00" }] })!, /Tuesday/);
  assert.match(agentSetupApi.businessHoursIssue({ ...closed(), wed: [{ from: "09:00", to: "09:00" }] })!, /Wednesday/);
  assert.match(agentSetupApi.businessHoursIssue({ ...closed(), thu: [{ from: "", to: "18:00" }] })!, /Thursday/);
  assert.match(
    agentSetupApi.businessHoursIssue({ ...closed(), fri: [{ from: "09:00", to: "14:00" }, { from: "13:00", to: "18:00" }] })!,
    /Friday.*overlap/,
  );
  assert.match(
    agentSetupApi.businessHoursIssue({
      ...closed(),
      sat: [{ from: "08:00", to: "09:00" }, { from: "10:00", to: "11:00" }, { from: "12:00", to: "13:00" }, { from: "14:00", to: "15:00" }],
    })!,
    /Saturday.*at most 3/,
  );
});

test("a refused text names the field, the language and the rule", () => {
  const error = apiError("PERSONA_SETTING_INVALID", 422, {
    issues: [
      { field: "holdingMessage.texts", language: "ru", reason: "mentions_handover" },
      { field: "holdingMessage.personTexts", language: "uz-Cyrl", reason: "claims_to_be_human" },
    ],
  });
  const messages = agentSetupApi.personaIssueMessages(error);
  assert.equal(messages.length, 2);
  assert.match(messages[0]!, /in Russian says a person will reply/);
  assert.match(messages[1]!, /asks for a person in Uzbek \(Cyrillic\) says the agent is a person/);

  // Anything else is not a persona error and yields nothing to list.
  assert.deepEqual(agentSetupApi.personaIssueMessages(apiError("CONFIGURATION_REVISION_CONFLICT", 409)), []);
  assert.deepEqual(agentSetupApi.personaIssueMessages(apiError("PERSONA_SETTING_INVALID", 422)), []);
  assert.deepEqual(agentSetupApi.personaIssueMessages(new Error("network")), []);
});

test("the daily test limit is read from the error, and only from that error", () => {
  assert.deepEqual(
    agentSetupApi.testLimitDetails(apiError("TEST_CHAT_LIMIT_REACHED", 429, { limit: 50, used: 50, resetsAt: "2026-10-11T00:00:00.000Z" })),
    { limit: 50, resetsAt: "2026-10-11T00:00:00.000Z" },
  );
  assert.deepEqual(agentSetupApi.testLimitDetails(apiError("TEST_CHAT_LIMIT_REACHED", 429)), { limit: null, resetsAt: null });
  assert.equal(agentSetupApi.testLimitDetails(apiError("RATE_LIMITED", 429)), null);
});

test("every readiness item the server sends has words and somewhere to go", () => {
  const keys = ["business_basics", "source_processed", "facts_reviewed", "tone_set", "holding_message_set", "tested", "channel_connected"];
  for (const key of keys) {
    const text = agentSetupApi.readinessItemText({ key, done: false, weight: 10, action: "x" });
    assert.ok(text.title && text.action, `${key} has no title or action`);
    // Either a card and a field on this page, or another page. Never a bare hash.
    if ("href" in text.target) assert.ok(text.target.href.startsWith("/"), `${key} has nowhere to go`);
    else assert.ok(text.target.section && text.target.field, `${key} names no field`);
  }
  assert.match(
    agentSetupApi.readinessItemText({ key: "tested", done: false, weight: 10, action: "open_test", detail: { sent: 1, needed: 3 } }).text,
    /1 of 3/,
  );
  assert.match(
    agentSetupApi.readinessItemText({ key: "facts_reviewed", done: false, weight: 20, action: "review_facts", detail: { waiting: 4, oldestDays: 9 } }).text,
    /4 waiting/,
  );
  // A key added on the server later still renders rather than throwing.
  assert.equal(agentSetupApi.readinessItemText({ key: "something_new", done: false, weight: 5, action: "x" }).title, "something new");
});

test("the checklist and the page use the same name for the holding message", () => {
  // The item used to read "Set the we'll-get-back-to-you message" and land on
  // a card called something else, so the person could not tell they had arrived.
  const text = agentSetupApi.readinessItemText({ key: "holding_message_set", done: false, weight: 10, action: "edit_behaviour" });
  assert.equal(text.title, "Message while the agent checks");
  assert.deepEqual(text.target, { section: "holding", field: "holding-text-field" });
});

test("business basics says what is missing, in the page's own field names", () => {
  const basics = {
    companyName: "Seed Shop", replyLanguages: ["uz", "ru"], timezone: null, workingHours: "", businessHours: null,
  };
  assert.deepEqual(agentSetupApi.businessBasicsMissing(basics), ["Time zone", "Business hours"]);
  assert.equal(agentSetupApi.missingFieldsSentence(["Time zone", "Business hours"]), "Time zone and business hours not set.");
  assert.equal(
    agentSetupApi.missingFieldsSentence(["Company name", "Time zone", "Business hours"]),
    "Company name, time zone and business hours not set.",
  );

  // The server's placeholder name is not a name.
  assert.deepEqual(
    agentSetupApi.businessBasicsMissing({ ...basics, companyName: "Company", timezone: "Asia/Tashkent", workingHours: "9-18" }),
    ["Company name"],
  );
  // Either the old free-text line or weekday hours counts as hours, as on the server.
  assert.deepEqual(agentSetupApi.businessBasicsMissing({ ...basics, timezone: "Asia/Tashkent", workingHours: "Mon-Fri 9-18" }), []);
  assert.deepEqual(
    agentSetupApi.businessBasicsMissing({
      ...basics, timezone: "Asia/Tashkent",
      businessHours: { ...agentSetupApi.emptyBusinessHours(), mon: [{ from: "09:00", to: "18:00" }] },
    }),
    [],
  );
  // Every day closed is not hours.
  assert.deepEqual(
    agentSetupApi.businessBasicsMissing({ ...basics, timezone: "Asia/Tashkent", businessHours: agentSetupApi.emptyBusinessHours() }),
    ["Business hours"],
  );

  const item = { key: "business_basics", done: false, weight: 15, action: "edit_business_profile" };
  const text = agentSetupApi.readinessItemText(item, { basicsMissing: ["Time zone", "Business hours"] });
  assert.equal(text.text, "Time zone and business hours not set.");
  // The action lands on the first missing field, not on the top of the card.
  assert.deepEqual(text.target, { section: "business", field: "field-timezone" });
});

/* --- Knowledge ---------------------------------------------------------------- */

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
  assert.match(knowledgeApi.knowledgeFileIssue({ name: "prices.xls", size: 2048 })!, /PDF, DOCX, TXT, CSV or XLSX/);
  assert.match(knowledgeApi.knowledgeFileIssue({ name: "prices.csv", size: 0 })!, /empty/);
  assert.match(knowledgeApi.knowledgeFileIssue({ name: "prices.csv", size: 10 * 1024 * 1024 + 1 })!, /10 MB/);
});

test("a column mapping follows the server's three rules", () => {
  const mapping: KnowledgeTableMapping = { hasHeader: true, name: 0, code: null, price: 1, currency: null, unit: null, description: null };
  assert.equal(knowledgeApi.tableMappingIssue(mapping, 3), null);
  assert.equal(knowledgeApi.tableMappingIssue({ ...mapping, name: null, code: 2 }, 3), null);
  assert.match(knowledgeApi.tableMappingIssue({ ...mapping, name: null }, 3)!, /name or its code/);
  assert.match(knowledgeApi.tableMappingIssue({ ...mapping, price: 0 }, 3)!, /one thing only/);
  assert.match(knowledgeApi.tableMappingIssue({ ...mapping, price: 3 }, 3)!, /does not exist/);
});

test("an uploaded file is titled from its name, sent as a field of its own", async () => {
  // Found against the real server: it reads multipart file names as Latin-1,
  // so a Cyrillic file name became the source's title as mojibake.
  assert.equal(knowledgeApi.titleFromFileName("Прайс мебель.xlsx"), "Прайс мебель");
  assert.equal(knowledgeApi.titleFromFileName("price.list.v2.csv"), "price.list.v2");
  assert.equal(knowledgeApi.titleFromFileName(".csv"), ".csv");
  assert.equal(knowledgeApi.titleFromFileName("x".repeat(300) + ".pdf").length, 240);
});

test("only spreadsheets have columns to check", () => {
  assert.equal(knowledgeApi.isTableSource({ sourceFormat: "csv" }), true);
  assert.equal(knowledgeApi.isTableSource({ sourceFormat: "xlsx" }), true);
  assert.equal(knowledgeApi.isTableSource({ sourceFormat: "pdf" }), false);
});

test("the follow-up report says what happened to waiting customers, or nothing", () => {
  const report = (overrides: Partial<WaitingCustomersFollowUp> = {}): WaitingCustomersFollowUp => ({
    checked: 0, sent: 0, answered: [], outsideWindow: [], stillWaiting: [], notChecked: 0, jobId: null, ...overrides,
  });

  // Nobody was waiting: approving a source must not announce "0 customers".
  assert.equal(knowledgeApi.followUpSummary(report()), null);
  assert.equal(knowledgeApi.followUpSummary(undefined), null);

  assert.equal(knowledgeApi.followUpSummary(report({ answered: ["c1"] })), "Sales Agent answered 1 waiting customer.");

  const full = knowledgeApi.followUpSummary(report({
    answered: ["c1", "c2"], outsideWindow: ["c3"], stillWaiting: ["c4", "c5"], notChecked: 12, jobId: "job_1",
  }))!;
  assert.match(full, /answered 2 waiting customers/);
  assert.match(full, /1 could not be messaged because the 24-hour window has closed/);
  assert.match(full, /2 are still waiting/);
  assert.match(full, /12 more are being checked in the background/);
});

/* --- Conversations and leads ---------------------------------------------------- */

test("not-spam posts to its own action with the revision", async () => {
  const calls = captureFetch({ conversation: {} });
  await setConversationState("wsp_1", "conv_1", "not-spam", 4);
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp_1/sales-operator/conversations/conv_1/not-spam");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { expectedRevision: 4 });
});

test("only the intents the agent acts on are named", () => {
  assert.equal(intentLabel("purchase_statement"), "Says they will buy");
  assert.equal(intentLabel("spam"), "Spam");
  // Free-text intents can change on the server; they are hidden, not shown raw.
  assert.equal(intentLabel("pricing_question"), null);
  assert.equal(intentLabel(null), null);
});

test("ready to buy comes from the agent's tag alone", () => {
  assert.equal(isReadyToBuy({ tags: ["ready_to_buy"] }), true);
  assert.equal(isReadyToBuy({ tags: ["other"] }), false);
  // Rows from a server that predates tags have no field at all.
  assert.equal(isReadyToBuy({}), false);
});

test("a lost reason is shown only for a lost lead with a stated reason", () => {
  assert.equal(lostReasonLabel({ status: "lost", lostReason: "bought_elsewhere" }), "Bought elsewhere");
  assert.equal(lostReasonLabel({ status: "lost", lostReason: "no_longer_needed" }), "No longer needed");
  // The agent could not tell why: there is nothing worth printing.
  assert.equal(lostReasonLabel({ status: "lost", lostReason: "not_stated" }), null);
  assert.equal(lostReasonLabel({ status: "lost", lostReason: null }), null);
  // A reason left behind on a lead that was reopened must not follow it.
  assert.equal(lostReasonLabel({ status: "qualified", lostReason: "bought_elsewhere" }), null);
});

/* --- Credits ------------------------------------------------------------------ */

test("credits are shown to customers only when charged, and in audit to staff alone", () => {
  // Enforcement: the customer is paying, so they see it.
  assert.equal(creditsApi.creditsPanelVisible({ mode: "enforce" }), true);
  // Audit: would-be figures read as a bill. Staff only, on the server's word.
  assert.equal(creditsApi.creditsPanelVisible({ mode: "audit", viewerIsInternal: true }), true);
  assert.equal(creditsApi.creditsPanelVisible({ mode: "audit", viewerIsInternal: false }), false);
  // The field is absent today, and absent must mean no: an owner is not staff.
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

test("credit purposes and ledger entries read as words", () => {
  assert.equal(creditsApi.creditPurposeLabel("agent_reply"), "Replies to customers");
  assert.equal(creditsApi.creditPurposeLabel("some_new_thing"), "Some new thing");
  assert.equal(creditsApi.creditPurposeLabel(null), "Other");
  assert.equal(creditsApi.ledgerEntryLabel({ type: "consume", purpose: "operator_talk" }), "Questions to Sales Operator");
  assert.equal(creditsApi.ledgerEntryLabel({ type: "grant_plan", purpose: null }), "Plan allowance");
});

test("the usage request asks for the grouping it shows", async () => {
  const calls = captureFetch({});
  await creditsApi.getCreditUsage("wsp_1", { groupBy: "purpose" });
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp_1/credits/usage?groupBy=purpose");
});

test("a warning has a sentence; no warning has none", () => {
  assert.equal(creditsApi.creditWarningText(null), null);
  assert.match(creditsApi.creditWarningText({ type: "exhausted", severity: "critical", messageKey: "credits.warning.exhausted" })!, /run out/);
  assert.match(creditsApi.creditWarningText({ type: "unknown_later", severity: "info", messageKey: "x" })!, /running low/);
});
