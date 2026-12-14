import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { NAV } from "@/components/console/nav";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("the top bar holds the open tabs, and the page below brings the one heading", async () => {
  const shell = await read("components/console/AppShell.tsx");
  const top = shell.slice(shell.indexOf('<header className="top">'), shell.indexOf("</header>"));
  assert.match(top, /<WorkspaceTabsBar \/>/, "the tabs are part of the top bar");
  assert.doesNotMatch(shell, /<h1/, "a title in the bar repeated the tab and the page heading");

  for (const [file, heading] of [
    ["components/workspace/HomeView.tsx", 't("home.greeting.named"'],
    ["components/console/AgentWorkspace.tsx", "{name}"],
    ["components/workspace/DesktopView.tsx", 't("desktop.hero.title")'],
  ]) {
    const source = await read(file);
    const h1 = source.slice(source.indexOf("<h1>"), source.indexOf("</h1>"));
    assert.ok(h1.includes(heading), `${file} should give its page an <h1>`);
  }
});

test("Workflow does not wear the check mark that means done", () => {
  const workflow = NAV.flatMap((group) => group.items).find((item) => item.href === "/sales-operator");
  assert.ok(workflow);
  assert.notEqual(workflow.icon, "i-check");
});

test("console labels use the UI face; the code face is kept for codes", async () => {
  const css = await read("app/console.css");
  const mono = css.split("\n").filter((line) => line.includes("var(--mono)"));
  for (const line of mono) {
    assert.match(line, /\.mono \{|kbd|err-d|code-in/, `unexpected code face: ${line.trim().slice(0, 80)}`);
  }
  assert.doesNotMatch(css, /#F0C9A8|#5B2E0E/i, "the avatar takes its colours from the tokens");
});

test("the offline preview stays out of the product", async () => {
  async function files(dir: string): Promise<string[]> {
    const entries = await readdir(new URL(`../${dir}`, import.meta.url), { withFileTypes: true });
    const nested = await Promise.all(entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? files(path) : Promise.resolve(/\.(ts|tsx)$/.test(entry.name) ? [path] : []);
    }));
    return nested.flat();
  }
  for (const dir of ["app", "components", "src"]) {
    for (const file of await files(dir)) {
      const source = await read(file);
      assert.doesNotMatch(source, /scripts\/preview|tests\/visual\/fixtures/, `${file} imports preview-only code`);
    }
  }
});

test("the tab bar's + opens a choice of agents and pages, not Home again", async () => {
  const { newTabChoices } = await import("@/components/console/nav");
  const { FEATURES_OFF } = await import("@/src/lib/features");
  const choices = newTabChoices(FEATURES_OFF, []);
  const hrefs = choices.map((choice) => choice.href);
  assert.ok(!hrefs.includes("/workspace"), "Home is pinned and always open");
  assert.ok(hrefs.includes("/sales-operator"), "the Sales Agent is offered as one tool");
  assert.ok(!hrefs.some((href) => href.startsWith("/sales-operator/")), "its sections open inside the tool");
  assert.ok(hrefs.includes("/agents") && hrefs.includes("/settings/billing"));
  assert.ok(!hrefs.includes("/activity"), "a flagged-off page stays hidden");
  const bar = await read("components/console/WorkspaceTabsBar.tsx");
  assert.doesNotMatch(bar, /className="wtabs-new" href=/, "+ is a button with a menu, not a link to Home");
});

test("inside an agent, its own sidebar replaces the workspace's", async () => {
  const shell = await read("components/console/AppShell.tsx");
  // The workspace switcher and the workspace's navigation show only when no agent sidebar is given.
  const swap = shell.slice(shell.indexOf("{agentNav ?? ("), shell.indexOf('<div className="side-foot">'));
  assert.match(swap, /ws-wrap/);
  assert.match(swap, /visibleNav\(features, permissions\)/);
  const agent = await read("components/console/AgentWorkspace.tsx");
  assert.match(agent, /<AppShell agentNav=\{agentNav\}>/);
  assert.match(agent, /href="\/workspace"/, "a way back to Home");
  assert.match(agent, /toolSections\(agent, features, permissions\)/, "sections keep their flags and permissions");
  assert.doesNotMatch(agent, /visibleNav/, "no workspace pages in an agent's sidebar");
  // Every agent the navigation opens as a tool has a layout that uses the agent workspace.
  for (const group of NAV.filter((candidate) => candidate.tool)) {
    const layout = await read(`app${group.tool!.href}/layout.tsx`);
    const shellName = layout.match(/<(\w+Shell)>/)?.[1];
    assert.ok(shellName, `${group.label} has a shell`);
    const file = (await readdir("components", { recursive: true })).find((name) => name.endsWith(`${shellName}.tsx`));
    assert.ok(file, `${shellName} exists`);
    assert.match(await read(`components/${file}`), /<AgentWorkspace/, `${group.label} opens as an agent workspace`);
  }
});

test("an agent's workflow holds its setup and settings as tabs of one page", async () => {
  const agent = await read("components/console/AgentWorkspace.tsx");
  assert.match(agent, /className="agent-tabs"/, "the active section's tabs show under the heading");
  assert.match(agent, /aria-current=\{isActive\(tab\) \? "page" : undefined\}/);
  // Both settings tabs are the one setup view, so a jump can cross between them.
  assert.match(await read("app/sales-operator/knowledge/page.tsx"), /<AgentSetupView part="knowledge" \/>/);
  assert.match(await read("app/sales-operator/agent/page.tsx"), /<AgentSetupView part="settings" \/>/);
  const setup = await read("components/sales-operator/AgentSetupView.tsx");
  assert.match(setup, /router\.push\(`\$\{SETUP_PART_HREF\[home\]\}/, "a jump to a card on the other tab opens that tab");
  // Company knowledge is gated like Agent setup, by the middleware too.
  assert.match(await read("middleware.ts"), /"\/sales-operator\/knowledge"/);
});
