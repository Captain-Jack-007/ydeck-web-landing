import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { resolveAgentStatus as resolveCardStatus } from "@/src/lib/agents";
import { isSalesAgentNotAdded, resolveAgentStatus } from "@/src/lib/agent-status";
import { resolveAttentionItems } from "@/src/lib/workspace-attention";
import {
  HOME_TAB_ID,
  INITIAL_TABS,
  MAX_OPEN_TABS,
  closeOtherTabs,
  closeTab,
  moveTab,
  openRoute,
  parseSavedTabs,
  tabFor,
} from "@/src/lib/workspace-tabs";

test("Home is the parent tab and an agent opens as one tab whatever section is open", () => {
  assert.equal(tabFor("/workspace")?.id, HOME_TAB_ID);
  const workflow = tabFor("/sales-operator");
  const leads = tabFor("/sales-operator/leads");
  assert.equal(workflow?.kind, "agent");
  assert.equal(workflow?.id, leads?.id, "sections open inside the agent's tab, like a folder");
  assert.equal(tabFor("/settings/plans")?.id, tabFor("/settings/billing")?.id, "billing's pages share one tab");
  // Settings has no tab: opened by its address, its window shows over Home.
  for (const path of ["/settings/profile", "/settings/general", "/settings/access", "/activity", "/desktop-portal", "/settings/devices"]) {
    assert.equal(tabFor(path)?.id, HOME_TAB_ID, path);
    assert.equal(tabFor(path)?.href, "/workspace", path);
  }
  const shown = openRoute(openRoute(INITIAL_TABS, "/sales-operator"), "/settings/billing");
  assert.deepEqual(shown.tabs.map((tab) => tab.id), [HOME_TAB_ID, "agent:sales-operator"], "no tab is added");
  assert.equal(shown.activeId, HOME_TAB_ID);
  assert.equal(tabFor("/agents")?.kind, "page");
  assert.equal(tabFor("https://evil.example/x"), null);
  assert.equal(tabFor("//evil.example/x"), null);
});

test("opening remembers where an agent's tab was, and reuses it", () => {
  let state = openRoute(INITIAL_TABS, "/sales-operator/leads");
  state = openRoute(state, "/agents");
  state = openRoute(state, "/sales-operator/conversations");
  assert.deepEqual(state.tabs.map((tab) => tab.id), [HOME_TAB_ID, "agent:sales-operator", "page:/agents"]);
  assert.equal(state.activeId, "agent:sales-operator");
  assert.equal(state.tabs[1].href, "/sales-operator/conversations");
  state = openRoute(state, "/workspace");
  assert.equal(state.activeId, HOME_TAB_ID);
  assert.equal(state.tabs[1].href, "/sales-operator/conversations", "switching away keeps the section");
});

test("closing shows the neighbour, Home cannot be closed, and other tabs can be closed at once", () => {
  let state = openRoute(INITIAL_TABS, "/sales-operator");
  state = openRoute(state, "/agents");
  state = openRoute(state, "/integrations");
  state = openRoute(state, "/agents");
  const middle = closeTab(state, "page:/agents");
  assert.equal(middle.go, "/integrations", "the right neighbour opens");
  const last = closeTab(middle.state, "page:/integrations");
  assert.equal(last.go, "/sales-operator", "the left one when it was last");
  const inactive = closeTab(state, "agent:sales-operator");
  assert.equal(inactive.go, null, "closing a background tab changes nothing on screen");
  assert.equal(closeTab(state, HOME_TAB_ID).state.tabs[0].id, HOME_TAB_ID);
  assert.deepEqual(closeOtherTabs(state, "page:/agents").tabs.map((tab) => tab.id), [HOME_TAB_ID, "page:/agents"]);
});

test("tabs move but Home stays pinned first, and the bar has a limit", () => {
  let state = openRoute(INITIAL_TABS, "/sales-operator");
  state = openRoute(state, "/agents");
  assert.deepEqual(moveTab(state, "page:/agents", 0).tabs.map((tab) => tab.id), [HOME_TAB_ID, "page:/agents", "agent:sales-operator"]);
  assert.equal(moveTab(state, HOME_TAB_ID, 2).tabs[0].id, HOME_TAB_ID);
  let many = INITIAL_TABS;
  for (let index = 0; index < MAX_OPEN_TABS + 5; index += 1) many = openRoute(many, `/page-${index}`);
  assert.equal(many.tabs.length, MAX_OPEN_TABS + 1);
  assert.equal(many.activeId, `page:/page-${MAX_OPEN_TABS + 4}`);
});

test("saved tabs are read back only when this code could have written them", () => {
  const saved = openRoute(openRoute(INITIAL_TABS, "/sales-operator/leads"), "/agents");
  assert.deepEqual(parseSavedTabs(JSON.stringify(saved)), saved);
  assert.deepEqual(parseSavedTabs("not json"), INITIAL_TABS);
  const tampered = parseSavedTabs(JSON.stringify({
    tabs: [
      { id: "page://evil.example", kind: "page", href: "//evil.example" },
      { id: "agent:sales-operator", kind: "agent", href: "/agents" },
      { id: "page:/agents", kind: "page", href: "/agents" },
    ],
    activeId: "nope",
  }));
  assert.deepEqual(tampered.tabs.map((tab) => tab.id), [HOME_TAB_ID, "page:/agents"]);
  assert.equal(tampered.activeId, HOME_TAB_ID);
});

test("a workspace without Sales Agent reads as not added, not as an outage", () => {
  assert.ok(isSalesAgentNotAdded("SALES_OPERATOR_NOT_INSTALLED"));
  assert.equal(isSalesAgentNotAdded("UNKNOWN"), false);
  const base = { channels: [], status: "error", instagramEnabled: false };
  assert.equal(resolveAgentStatus({ ...base, errorCode: "SALES_OPERATOR_NOT_INSTALLED" }).label, "status.notAdded");
  assert.equal(resolveAgentStatus({ ...base, errorCode: "UNKNOWN" }).label, "status.unavailable");
  const desktop = { state: "none" } as never;
  const card = resolveCardStatus({ id: "sales-operator", availability: "available" } as never, {
    channels: [], channelsStatus: "error", channelsErrorCode: "SALES_OPERATOR_NOT_INSTALLED", desktop,
  });
  assert.equal(card.label, "agents.status.notAdded");
  const items = resolveAttentionItems({
    channels: [], channelsStatus: "error", channelsError: { message: "x", code: "SALES_OPERATOR_NOT_INSTALLED" },
    desktop, instagramEnabled: false, now: 0,
  });
  assert.equal(items[0]?.id, "sales-agent-not-added");
  assert.equal(items[0]?.href, "/agents");
});

test("every page carries the tab bar, and Sales Agent opens as a workspace of its own", async () => {
  const shell = await readFile("components/console/AppShell.tsx", "utf8");
  assert.match(shell, /<WorkspaceTabsBar \/>/);
  const tool = await readFile("components/sales-operator/SalesOperatorShell.tsx", "utf8");
  assert.match(tool, /<AgentWorkspace/);
  assert.doesNotMatch(tool, /so-tool/);
});

test("a tab never keeps an address's query, so sign-in values are not stored", () => {
  assert.equal(tabFor("/sales-operator/channels/instagram?code=secret#x")?.href, "/sales-operator/channels/instagram");
  const saved = JSON.stringify({ tabs: [{ id: "agent:sales-operator", kind: "agent", href: "/sales-operator/channels?state=abc" }], activeId: "agent:sales-operator" });
  assert.equal(parseSavedTabs(saved).tabs[1].href, "/sales-operator/channels");
});
