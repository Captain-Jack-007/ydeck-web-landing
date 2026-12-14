import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { titleFor, toolSections, visibleNav } from "@/components/console/nav";
import { packageText, parseSalesWorkflow, sectionHref, stepHref } from "@/src/api/sales-operator/workflow";

const title = (en: string) => ({ en, ru: `${en} ru`, uz: `${en} uz` });

/** The response shape of GET /sales-operator/workflow, trimmed to two steps of each kind. */
const RESPONSE = {
  packageId: "ydeck.sales-operator",
  version: "0.4.0",
  surface: {
    kind: "tool",
    defaultSection: "workflow",
    sections: [
      { id: "workflow", icon: "workflow", title: title("Workflow") },
      { id: "channels", icon: "channel", title: title("Channels") },
      { id: "leads", icon: "lead", title: title("Leads") },
    ],
  },
  workflow: {
    schemaVersion: 1,
    steps: [
      { id: "connect_channel", kind: "setup", section: "channels", check: "channel_connected", title: title("Connect a channel") },
      { id: "go_live", kind: "setup", section: "channels", check: "agent_running", title: title("Go live") },
      { id: "qualified", kind: "stage", section: "leads", statuses: ["qualified"], title: title("Qualified") },
      { id: "won", kind: "stage", section: "leads", statuses: ["converted"], outcome: "won", title: title("Won") },
    ],
  },
  progress: {
    phase: "setup",
    current: "go_live",
    setupDone: 1,
    setupTotal: 2,
    openItems: 4,
    steps: [
      { id: "connect_channel", kind: "setup", section: "channels", state: "done" },
      { id: "go_live", kind: "setup", section: "channels", state: "current" },
      { id: "qualified", kind: "stage", section: "leads", count: 4, outcome: null },
      { id: "won", kind: "stage", section: "leads", count: 2, outcome: "won" },
    ],
  },
  attention: { needsAttention: 3, activeHandoffs: 1, followUpsWaiting: 0 },
  runtime: { status: "paused", autoReplyEnabled: true },
};

test("the workflow is read from the package and the server's progress", () => {
  const workflow = parseSalesWorkflow(RESPONSE);
  assert.ok(workflow);
  assert.equal(workflow.defaultSection, "workflow");
  assert.equal(workflow.current, "go_live");
  assert.deepEqual(workflow.setup.map((step) => [step.id, step.state]), [["connect_channel", "done"], ["go_live", "current"]]);
  assert.equal(workflow.setup[0].title.en, "Connect a channel", "titles come from the package, not the console");
  assert.deepEqual(workflow.stages.map((stage) => [stage.id, stage.count, stage.outcome]), [["qualified", 4, null], ["won", 2, "won"]]);
  assert.equal(workflow.openItems, 4, "won and lost deals are not open");
  assert.equal(workflow.attention.needsAttention, 3);
  assert.equal(workflow.runtimeStatus, "paused");
});

test("an unknown or malformed answer is no workflow, and bad entries are dropped", () => {
  assert.equal(parseSalesWorkflow(null), null);
  assert.equal(parseSalesWorkflow({ error: "SALES_OPERATOR_NOT_INSTALLED" }), null);
  assert.equal(parseSalesWorkflow({ ...RESPONSE, surface: { ...RESPONSE.surface, sections: [] } }), null);

  const tampered = parseSalesWorkflow({
    ...RESPONSE,
    progress: {
      ...RESPONSE.progress,
      current: "not-a-step",
      steps: [
        ...RESPONSE.progress.steps,
        { id: "<script>", kind: "setup", section: "channels", state: "done" },
        { id: "undeclared", kind: "stage", section: "leads", count: 9, outcome: null },
        { id: "qualified", kind: "stage", section: "leads", count: -5, outcome: "maybe" },
      ],
    },
  });
  assert.ok(tampered);
  assert.equal(tampered.current, null);
  assert.equal(tampered.setup.length, 2);
  assert.deepEqual(tampered.stages.at(-1), { id: "qualified", kind: "stage", section: "leads", title: title("Qualified"), count: 0, outcome: null });
});

test("package titles follow the person's language, Uzbek Cyrillic by rule", () => {
  const text = { en: "Leads", ru: "Лиды", uz: "Lidlar" };
  assert.equal(packageText(text, "en"), "Leads");
  assert.equal(packageText(text, "ru"), "Лиды");
  assert.equal(packageText(text, "uz-Latn"), "Lidlar");
  assert.equal(packageText(text, "uz-Cyrl"), "Лидлар");
  assert.equal(packageText({ en: "Leads", ru: "", uz: "" }, "ru"), "Leads");
});

test("each section the package names opens a real page, and an unknown one opens the workflow", async () => {
  const { readdir } = await import("node:fs/promises");
  for (const section of ["workflow", "conversations", "leads", "channels", "setup"]) {
    const href = sectionHref(section);
    const entries = await readdir(new URL(`../app${href}`, import.meta.url));
    assert.ok(entries.includes("page.tsx"), `${section} -> ${href} has no page`);
  }
  assert.equal(sectionHref("something-new"), "/sales-operator");
});

test("Sales Agent is one entry in the Home sidebar, with its own sidebar inside the tool", async () => {
  const group = visibleNav([]).find((candidate) => candidate.label === "Sales Agent");
  assert.ok(group?.tool, "Sales Agent opens as a tool");
  assert.equal(group.tool.href, "/sales-operator");
  for (const path of ["/sales-operator", "/sales-operator/leads", "/sales-operator/channels/instagram/return"]) {
    assert.equal(group.tool.match(path), true, path);
  }
  assert.equal(group.tool.match("/sales-operator-other"), false);
  assert.equal(titleFor("/sales-operator"), "Overview");

  // The agent's own sidebar is one flat list: daily work first, then the
  // setup pages under a "Setup" heading. Sections the person may not use stay
  // hidden; every role may read the setup and the settings, so those show.
  const viewerSections = toolSections("Sales Agent", []);
  assert.deepEqual(viewerSections.map((item) => item.href), ["/sales-operator", "/sales-operator/channels", "/sales-operator/knowledge", "/sales-operator/agent"]);
  const everythingSections = toolSections(
    "Sales Agent",
    ["sales_operator.conversation.read", "sales_operator.lead.read"],
  );
  assert.deepEqual(everythingSections.map((item) => item.href), [
    "/sales-operator", "/sales-operator/conversations", "/sales-operator/leads",
    "/sales-operator/channels", "/sales-operator/knowledge", "/sales-operator/agent",
  ]);
  assert.deepEqual(everythingSections.filter((item) => item.heading).map((item) => [item.href, item.heading]), [["/sales-operator/channels", "Setup"]]);
  // Overview is lit only on its own page; Channels stays lit on its sub-pages.
  const [overviewItem] = everythingSections;
  assert.equal(overviewItem!.match?.("/sales-operator"), true);
  assert.equal(overviewItem!.match?.("/sales-operator/leads"), false);
  assert.equal(overviewItem!.match?.("/sales-operator/knowledge"), false);
  const channels = everythingSections.find((item) => item.href === "/sales-operator/channels")!;
  assert.equal(channels.match?.("/sales-operator/channels/instagram/return"), true);
  assert.equal(titleFor("/sales-operator/knowledge"), "Company knowledge");

  // Teaching, prices and the test are done on Company knowledge.
  assert.equal(stepHref({ id: "learn_business", section: "setup" }), "/sales-operator/knowledge");
  assert.equal(stepHref({ id: "confirm_prices", section: "setup" }), "/sales-operator/knowledge");
  assert.equal(stepHref({ id: "test_agent", section: "setup" }), "/sales-operator/knowledge");
  assert.equal(stepHref({ id: "connect_channel", section: "channels" }), "/sales-operator/channels");

  const shell = await readFile(new URL("../components/sales-operator/SalesOperatorShell.tsx", import.meta.url), "utf8");
  assert.match(shell, /agent="Sales Agent"/);
  const agentWorkspace = await readFile(new URL("../components/console/AgentWorkspace.tsx", import.meta.url), "utf8");
  assert.match(agentWorkspace, /toolSections\(agent, permissions\)/);
  const appShell = await readFile(new URL("../components/console/AppShell.tsx", import.meta.url), "utf8");
  assert.match(appShell, /group\.tool/);
});

test("the Agents catalogue opens Sales Agent on its workflow", async () => {
  const agents = await readFile(new URL("../src/lib/agents.ts", import.meta.url), "utf8");
  assert.match(agents, /id: "sales-operator"[\s\S]*?href: "\/sales-operator",/);
});
