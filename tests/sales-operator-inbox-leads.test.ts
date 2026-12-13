import assert from "node:assert/strict";
import { test } from "node:test";
import { clearApiAccessToken } from "@/src/api/client";
import * as conversationsApi from "@/src/api/sales-operator/conversations";
import type { SalesMessage } from "@/src/api/sales-operator/conversations";
import { canApproveSource, approveBlockedKey } from "@/src/api/sales-operator/knowledge";
import { isClosedLead, leadWriteErrorKey } from "@/src/api/sales-operator/leads";
import { changedLeadEdits } from "@/components/sales-operator/LeadEditDialog";

const message = (id: string, extra: Partial<SalesMessage> = {}): SalesMessage => ({
  id, direction: "outbound", actor: "ai_agent", kind: "text", text: id, attachments: [], sentAt: "2026-10-24T10:00:00.000Z",
  deliveryStatus: "sent", suggestionStatus: null, safeErrorCode: null, ...extra,
});

test("a pending or discarded agent draft is not shown as a sent message", () => {
  const thread = conversationsApi.threadMessages([
    message("customer", { actor: "customer", direction: "inbound" }),
    message("pending-draft", { suggestionStatus: "pending", purpose: "agent_draft" }),
    message("discarded-draft", { suggestionStatus: "dismissed", purpose: "agent_draft" }),
    message("approved-draft", { suggestionStatus: "accepted" }),
    message("reply"),
  ]);
  assert.deepEqual(thread.map((item) => item.id), ["customer", "approved-draft", "reply"]);
});

test("'Needs a person' follows the agent's flag, not unread messages", () => {
  assert.equal(conversationsApi.needsPerson({ state: "needs_person", mode: "ai_active" }), true);
  assert.equal(conversationsApi.needsPerson({ state: "agent_handling", mode: "ai_active" }), false, "unread alone does not count");
  assert.equal(conversationsApi.needsPerson({ state: "taken_over", mode: "human_takeover" }), false);
  assert.equal(conversationsApi.needsPerson({ mode: "handoff_requested" }), true, "older servers without state");
});

test("opening or polling a conversation does not clear everyone's unread count", async () => {
  const urls: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    return new Response(JSON.stringify({ conversation: { id: "c1" }, messages: [] }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    await conversationsApi.getConversation("ws", "c1");
    assert.equal(urls[0], "/api/v1/workspaces/ws/sales-operator/conversations/c1?markRead=false");
  } finally {
    globalThis.fetch = originalFetch;
    clearApiAccessToken();
  }
});

test("rule refusals on a conversation get their own message, not 'someone changed this'", () => {
  assert.equal(conversationsApi.conversationRuleErrorKey("WINDOW_CLOSED"), "conv.notice.windowClosed");
  assert.equal(conversationsApi.conversationRuleErrorKey("HUMAN_HANDOFF_REQUIRED"), "conv.notice.handoffRequired");
  assert.equal(conversationsApi.conversationRuleErrorKey("CONVERSATION_REVISION_CONFLICT"), null);
});

test("the lead dialog sends only the fields the person changed", () => {
  const lead = { interest: "Sofa", city: "Tashkent", value: { amount: 500, currency: "USD" }, nextAction: "Call back" };
  assert.deepEqual(changedLeadEdits(lead, { ...lead }), {}, "saving untouched keeps the agent's values as the agent's");
  assert.deepEqual(changedLeadEdits(lead, { ...lead, city: "Samarkand" }), { city: "Samarkand" });
  assert.deepEqual(changedLeadEdits(lead, { ...lead, value: { amount: 600, currency: "USD" } }), { value: { amount: 600, currency: "USD" } });
  assert.deepEqual(changedLeadEdits(lead, { ...lead, interest: null }), { interest: null }, "clearing hands it back to the agent");
  assert.deepEqual(changedLeadEdits({ interest: null, city: null, value: null, nextAction: null }, { interest: null, city: null, value: null, nextAction: null }), {});
});

test("closed leads are not offered a stage change, and the refusal says why", () => {
  for (const status of ["converted", "lost", "spam", "blocked"]) assert.equal(isClosedLead({ status }), true, status);
  assert.equal(isClosedLead({ status: "qualified" }), false);
  assert.equal(leadWriteErrorKey({ status: 409, code: "LEAD_TRANSITION_INVALID" }, "stage"), "leads.stage.closed");
  assert.equal(leadWriteErrorKey({ status: 409, code: "LEAD_REVISION_CONFLICT" }, "stage"), "leads.conflict");
  assert.equal(leadWriteErrorKey({ status: 403, code: "FORBIDDEN" }, "edit"), "leads.noPermission.edit");
  assert.equal(leadWriteErrorKey({ status: 500, code: "INTERNAL" }, "edit"), null);
});

test("a knowledge source can be approved only once it has been read", () => {
  assert.equal(canApproveSource({ state: "needs_review", extractionStatus: "ready" }), true);
  assert.equal(canApproveSource({ state: "processing", extractionStatus: "processing" }), false);
  assert.equal(canApproveSource({ state: "needs_review", extractionStatus: "pending" }), false);
  assert.equal(approveBlockedKey({ state: "processing", extractionStatus: "processing" }), "knowledge.source.readingHint");
  assert.equal(approveBlockedKey({ state: "failed", extractionStatus: "failed" }), "knowledge.source.failedHint");
  assert.equal(approveBlockedKey({ state: "needs_review", extractionStatus: "ready" }), null);
});

test("viewers are not shown Leads, which the server refuses them", async () => {
  const { visibleNav } = await import("@/components/console/nav");
  const allOn = { conversations: true, leads: true, agentSetup: true, activity: true, credits: true };
  const hrefs = (permissions: string[]) => visibleNav(allOn, permissions).flatMap((group) => group.items.map((item) => item.href));
  assert.equal(hrefs(["workspace.read"]).includes("/sales-operator/leads"), false);
  assert.equal(hrefs(["workspace.read", "sales_operator.lead.read"]).includes("/sales-operator/leads"), true);
});
