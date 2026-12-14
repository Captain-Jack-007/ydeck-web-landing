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
    ["components/sales-operator/SalesOperatorShell.tsx", 't("nav.group.salesAgent")'],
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
