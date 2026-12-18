import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import { clearApiAccessToken } from "@/src/api/client";
import { en } from "@/src/i18n/dictionaries/en";
import { ru } from "@/src/i18n/dictionaries/ru";
import { uzLatn } from "@/src/i18n/dictionaries/uz-Latn";
import {
  getSalesAgentRuntimeReadiness,
  salesAgentRunView,
  startRefusalIssues,
  startSalesAgentRuntime,
} from "@/src/api/sales-operator/runtime";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  clearApiAccessToken();
});

test("the notice stays hidden while Sales Agent runs or nothing is loaded", () => {
  assert.deepEqual(salesAgentRunView({ runtime: null, readiness: null, errorCode: null }), { kind: "hidden" });
  assert.deepEqual(salesAgentRunView({ runtime: { status: "running", autoReplyEnabled: true }, readiness: null, errorCode: null }), { kind: "hidden" });
  assert.deepEqual(salesAgentRunView({ runtime: { status: "starting", autoReplyEnabled: false }, readiness: null, errorCode: null }), { kind: "hidden" });
});

test("a Sales Agent that was never started offers Start, without listing the package Start switches on", () => {
  const view = salesAgentRunView({
    runtime: { status: "stopped", autoReplyEnabled: false },
    readiness: { ready: false, issues: [{ code: "PACKAGE_DISABLED" }, { code: "KNOWLEDGE_REQUIRED" }] },
    errorCode: null,
  });
  assert.ok(view.kind === "start", "expected Start");
  assert.deepEqual(view.blockers, [{ label: "salesAgentRun.blocker.knowledge", href: "/sales-operator/knowledge" }]);
  assert.equal(view.error, null);
});

test("a paused Sales Agent offers Resume", () => {
  assert.equal(salesAgentRunView({ runtime: { status: "paused", autoReplyEnabled: false }, readiness: null, errorCode: null }).kind, "resume");
});

test("a refused start says why in the owner's words", () => {
  const view = (errorCode: string) => {
    const result = salesAgentRunView({ runtime: { status: "stopped", autoReplyEnabled: false }, readiness: null, errorCode });
    return result.kind === "hidden" ? null : result.error;
  };
  assert.equal(view("SALES_OPERATOR_FEATURE_DISABLED"), "salesAgentRun.error.featureOff");
  assert.equal(view("KNOWLEDGE_NOT_APPROVED"), "salesAgentRun.blocker.knowledge");
  assert.equal(view("SALES_OPERATOR_PACKAGE_DISABLED"), "salesAgentRun.error.planOff");
  assert.equal(view("SOMETHING_ELSE"), "salesAgentRun.error.generic");
});

test("Start posts to the runtime start endpoint and readiness reads only issue codes", async () => {
  const calls: { url: string; method: string }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? "GET" });
    const body = url.endsWith("/readiness")
      ? { ready: false, issues: [{ code: "KNOWLEDGE_REQUIRED", message: "Approve at least one business knowledge source." }, { nope: 1 }] }
      : { status: "running", autoReplyEnabled: true };
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  assert.deepEqual(await startSalesAgentRuntime("ws 1"), { status: "running", autoReplyEnabled: true });
  assert.deepEqual(await getSalesAgentRuntimeReadiness("ws 1"), { ready: false, issues: [{ code: "KNOWLEDGE_REQUIRED" }] });
  assert.equal(calls[0]!.method, "POST");
  assert.match(calls[0]!.url, /\/api\/v1\/workspaces\/ws%201\/sales-operator\/runtime\/start$/);
});

test("every notice string exists in English, Russian and Uzbek", async () => {
  const keys = Object.keys(en).filter((key) => key.startsWith("salesAgentRun."));
  assert.ok(keys.length >= 15);
  for (const key of keys) {
    assert.ok((ru as Record<string, string>)[key], `ru is missing ${key}`);
    assert.ok((uzLatn as Record<string, string>)[key], `uz-Latn is missing ${key}`);
  }
  const channels = await readFile("components/sales-operator/ChannelsView.tsx", "utf8");
  assert.match(channels, /<SalesAgentRunNotice hasChannel=/);
});

test("a refused Start names each open step it sent back, the package included", () => {
  const view = salesAgentRunView({
    runtime: { status: "stopped", autoReplyEnabled: false },
    readiness: { ready: false, issues: [{ code: "CONFIGURATION_REQUIRED" }] },
    errorCode: "CHANNEL_CONFIGURATION_INCOMPLETE",
    errorIssues: ["CONFIGURATION_REQUIRED", "PACKAGE_DISABLED", "SOMETHING_NEW"],
  });
  assert.ok(view.kind === "start", "expected Start");
  assert.deepEqual(view.blockers, [
    { label: "salesAgentRun.blocker.configuration", href: "/sales-operator/agent" },
    { label: "salesAgentRun.blocker.package", href: null },
  ]);
  assert.equal(view.error, "salesAgentRun.error.incomplete");
});

test("the open steps are read only from a list of codes in the refusal's details", () => {
  assert.deepEqual(startRefusalIssues({ issues: ["CHANNEL_REQUIRED", 4, null] }), ["CHANNEL_REQUIRED"]);
  assert.deepEqual(startRefusalIssues({ issues: "CHANNEL_REQUIRED" }), []);
  assert.deepEqual(startRefusalIssues(null), []);
});
