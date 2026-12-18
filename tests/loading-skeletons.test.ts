import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Bone, TableSkeleton } from "@/components/console/Skeleton";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("a skeleton block is decorative: the wrapper carries the one loading label", () => {
  const bone = renderToStaticMarkup(createElement(Bone, { w: 40, h: 12 }));
  assert.match(bone, /class="sk"/);
  assert.match(bone, /aria-hidden="true"/);

  const table = renderToStaticMarkup(createElement(TableSkeleton, { rows: 2, cols: 3 }));
  assert.equal((table.match(/class="sk"/g) ?? []).length, 3 + 2 * 3, "a header row and two rows of three");
});

test("Home is a skeleton until the counts it is built from have answered", async () => {
  const home = await read("components/workspace/HomeView.tsx");
  assert.match(home, /if \(!loaded\) return <HomeSkeleton \/>;/);
  const gate = home.slice(home.indexOf("const loaded ="), home.indexOf("const overviewLoading"));
  for (const part of ["settled(channelsStatus)", "settled(summaryStatus)", 'devicesStatus !== "loading"', "securityLoaded", "!members.loading"]) {
    assert.ok(gate.includes(part), `Home waits for ${part}`);
  }
  // The two counts from the overview wait for it rather than showing "—" or 0.
  assert.match(home, /overviewLoading \? pending : stat\(waiting\)/);
  assert.match(home, /overviewLoading \? pending : stat\(overview\?\.conversationsTotal/);
  // The activity feed draws rows, not a line of text, while it loads.
  assert.doesNotMatch(home, /events === null \? \(\s*<div className="card-b"><p className="muted"/);
});

test("the overview says whether it has answered, and a failed first load is an error, not a hang", async () => {
  const provider = await read("src/providers/sales-operator-channels-provider.tsx");
  assert.match(provider, /overviewStatus: LoadStatus;/);
  assert.match(provider, /setOverviewStatus\(currentWorkspaceId \? "loading" : "idle"\)/);
  assert.match(provider, /refreshDependents\(currentWorkspaceId\)\.catch\(\(\) => undefined\)/);
  assert.match(provider, /setOverviewStatus\(\(current\) => \(current === "ready" \? current : "error"\)\)/);
});

test("Sales Agent pages show their shape while loading and never an empty or zero answer", async () => {
  const workflow = await read("components/sales-operator/SalesWorkflowView.tsx");
  assert.match(workflow, /status === "loading"\) return <WorkflowSkeleton/);

  const leads = await read("components/sales-operator/LeadsView.tsx");
  assert.match(leads, /if \(status === "loading"\) \{\s*return <Loading[^>]*><CardSkeleton rows=\{3\} avatar heading=\{false\} \/><\/Loading>;/,
    "one plain card until the list answers: the table or the empty card come after");

  const conversations = await read("components/sales-operator/ConversationsView.tsx");
  assert.match(conversations, /listStatus === "ready" && visible\.length === 0/, "no 'no match' while loading");
  assert.match(conversations, /listStatus === "error" && items\.length === 0/, "a failed list says so");
  assert.match(conversations, /if \(listLoading\) \{\s*return <Loading><CardSkeleton rows=\{3\} avatar heading=\{false\} \/><\/Loading>;/,
    "one plain card until the list answers, not the three-panel inbox");
  assert.doesNotMatch(conversations, /detailLoading \|\| listLoading/, "thread and lead panels wait only for a selected conversation");
  assert.match(conversations, /const detailLoading = Boolean\(currentId\)/);

  const channels = await read("components/sales-operator/ChannelsView.tsx");
  assert.match(channels, /\(status === "idle" \|\| status === "loading"\) && connections\.length === 0 \? \(\s*<Loading[^>]*>\s*<CardSkeleton rows=\{2\} avatar heading=\{false\} \/>\s*<\/Loading>/,
    "one card, the same shape as the empty card");

  const setup = await read("components/sales-operator/AgentSetupView.tsx");
  assert.match(setup, /status === "loading" \? \(\s*<Loading/);
  assert.match(setup, /part === "knowledge" && status !== "loading" \? \(\s*<ReadinessCard/);
});

test("Agents, Integrations, Activity and Desktop wait for their data, and keep errors apart", async () => {
  const agents = await read("components/console/AgentsPage.tsx");
  assert.match(agents, /const loading = channelsStatus === "idle" \|\| channelsStatus === "loading" \|\| voice\.load === "loading";/);
  assert.match(agents, /\{loading \? \(\s*<Loading><AgentGridSkeleton/, "Sales Agent's channels and Voice Agent's status both come in first");

  const integrations = await read("components/console/IntegrationsPage.tsx");
  assert.match(integrations, /channelsStatus === "error" \? \(/, "a failed load is not 'no channels'");
  assert.match(integrations, /desktop\.state === "unavailable" \? \(/, "a failed load is not 'no computers'");

  const activity = await read("components/console/ActivityView.tsx");
  assert.match(activity, /status === "loading" \? \(\s*<Loading/);
  assert.match(activity, /status === "error" \? \(/);

  const desktop = await read("components/workspace/DesktopView.tsx");
  assert.match(desktop, /devicesLoading \? \(/, "no 'No computer' before devices answer");
});
