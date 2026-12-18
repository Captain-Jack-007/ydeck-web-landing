import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { NAV, SETTINGS_HREF, isSettingsPath, settingsSections } from "@/components/console/nav";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("the top bar holds the open tabs, and the page below brings the one heading", async () => {
  const shell = await read("components/console/AppShell.tsx");
  const top = shell.slice(shell.indexOf('<header className="top"'), shell.indexOf("</header>"));
  assert.match(top, /<WorkspaceTabsBar \/>/, "the tabs are part of the top bar");
  assert.doesNotMatch(shell, /<h1/, "a title in the bar repeated the tab and the page heading");

  for (const [file, heading] of [
    ["components/workspace/HomeView.tsx", 't("home.greeting.named"'],
    ["components/console/AgentWorkspace.tsx", "{word(current.label)}"],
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
  const choices = newTabChoices([]);
  const hrefs = choices.map((choice) => choice.href);
  assert.ok(!hrefs.includes("/workspace"), "Home is pinned and always open");
  assert.ok(hrefs.includes("/sales-operator"), "the Sales Agent is offered as one tool");
  assert.ok(!hrefs.some((href) => href.startsWith("/sales-operator/")), "its sections open inside the tool");
  assert.ok(hrefs.includes("/agents"));
  // Settings opens as a window from the profile menu, never as a tab.
  assert.ok(!hrefs.some((href) => isSettingsPath(href)), "no Settings section is offered as a tab");
  const bar = await read("components/console/WorkspaceTabsBar.tsx");
  assert.doesNotMatch(bar, /className="wtabs-new" href=/, "+ is a button with a menu, not a link to Home");
});

test("inside an agent, its own sidebar replaces the workspace's", async () => {
  const shell = await read("components/console/AppShell.tsx");
  // Home's own list shows only when no agent sidebar is given; Home's list
  // holds no workspace or Desktop pages, which live in the profile menu.
  assert.match(shell, /const ownNav = agentNav;/);
  assert.match(shell, /\{ownNav \?\? homeNav\}/);
  assert.match(shell, /const groups = visibleNav\(permissions\)/);
  const home = shell.slice(shell.indexOf("const homeNav"), shell.indexOf("return (", shell.indexOf("const homeNav")));
  assert.match(home, /!group\.tool && !group\.place/, "Settings pages stay out of Home's list");
  // The tab bar spans the window above every sidebar, with Home pinned first.
  const top = shell.slice(shell.indexOf('<header className="top"'), shell.indexOf("</header>"));
  assert.ok(top.indexOf("<WorkspaceTabsBar />") > top.indexOf('className="brand"'), "the logo, then the tabs");
  assert.ok(shell.indexOf('<header className="top"') < shell.indexOf("<aside"), "the tab bar sits above the sidebar");
  assert.match(await read("src/lib/workspace-tabs.ts"), /HOME_HREF = "\/workspace"/, "Home is always a tab away");
  // The profile button sits at the foot of whichever sidebar is shown.
  const side = shell.slice(shell.indexOf("<aside"), shell.indexOf("</aside>"));
  assert.ok(side.indexOf("me-wrap") > side.indexOf("{ownNav ?? homeNav}"), "profile menu below the list");
  const agent = await read("components/console/AgentWorkspace.tsx");
  assert.match(agent, /<AppShell agentNav=\{agentNav\}>/);
  assert.match(agent, /toolSections\(agent, permissions\)/, "sections keep their permissions");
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

test("Settings opens as a window over the page, and the profile menu stays short", async () => {
  const shell = await read("components/console/AppShell.tsx");
  // The profile menu opens the window over the page you are on: no address, no tab.
  assert.match(shell, /onClick=\{openSettings\}/);
  assert.match(shell, /setSettingsAt\(SETTINGS_HREF\)/);
  assert.match(shell, /<SettingsWindow at=\{settingsAt\} onGo=\{setSettingsAt\} onClose=\{closeSettings\} \/>/);
  // A Settings address opens the same window over Home, and closing goes back.
  assert.match(shell, /const settingsRoute = !agentNav && isSettingsPath\(pathname\)/);
  assert.match(shell, /settingsRoute \? <HomeBehind \/> : children/);
  assert.match(shell, /<SettingsWindow at=\{pathname\} onClose=\{closeSettings\}>\{children\}<\/SettingsWindow>/);
  assert.match(shell, /router\.push\(back\)/);
  // Nothing behind the window can be reached while it is open.
  for (const part of ['<header className="top" inert={settingsOpen}>', "<aside inert={settingsOpen}", '<main className="view" tabIndex={-1} inert={settingsOpen}>']) {
    assert.ok(shell.includes(part), part);
  }
  assert.doesNotMatch(shell, /settingsNav/, "Settings no longer takes over the sidebar");
  for (const path of ["/settings/profile", "/settings/general", "/settings/access", "/settings/plans", "/activity", "/desktop-portal", "/settings/devices"]) {
    assert.ok(isSettingsPath(path), path);
  }
  for (const path of ["/workspace", "/agents", "/sales-operator/agent"]) {
    assert.equal(isSettingsPath(path), false, path);
  }
  // The menu: the account, the workspaces, Settings and sign out. Nothing else.
  const menu = shell.slice(shell.indexOf('className="pop me-pop"'), shell.indexOf("{sideOpen ? <div className=\"scrim\""));
  assert.ok(menu.length > 0, "the menu is found");
  assert.match(menu, /href=\{SETTINGS_HREF\}/);
  assert.match(menu, /selectWorkspace/);
  assert.match(menu, /signOut/);
  assert.doesNotMatch(menu, /LOCALES|\/settings\/security|\/settings\/access|\/desktop-portal/);
  assert.ok(existsSync(new URL("../app/settings/general/page.tsx", import.meta.url)), "the language sits on Settings' General page");
  // No visible scrollbar in a sidebar or the menu.
  const css = await read("app/console.css");
  assert.match(css, /\.console \.side, \.console \.me-pop[^{]*\{ scrollbar-width: none;/);});

test("The profile menu floats outside the sidebar, so its edge never cuts it", async () => {
  const shell = await read("components/console/AppShell.tsx");
  const side = shell.slice(shell.indexOf("<aside"), shell.indexOf("</aside>"));
  assert.match(side, /className="me-btn"/, "the button stays at the foot of the sidebar");
  assert.doesNotMatch(side, /me-pop/, "the menu is not inside the sidebar");
  assert.ok(shell.indexOf('className="pop me-pop"') > shell.indexOf("</aside>"), "the menu comes after the sidebar");
  assert.match(shell, /getBoundingClientRect\(\)/, "it is placed from the profile button");
  assert.match(shell, /mePopRef\.current\?\.contains\(target\)/, "a click inside the menu keeps it open");
  const css = await read("app/console.css");
  assert.match(css, /\.console \.me-pop \{ position: fixed;/);
  assert.match(css, /\.console \.side \{[^}]*overflow-x: hidden;/, "the sidebar never scrolls sideways");
});

test("The Settings window has a search, the account, then sections in groups", async () => {
  // Settings opens on General, which has no heading; the rest come in groups, privacy last.
  assert.equal(SETTINGS_HREF, "/settings/general");
  const sections = settingsSections(["workspace.billing.read", "workspace.members.read", "workspace.audit.read"]);
  assert.equal(sections[0].label, undefined);
  assert.deepEqual(sections[0].items.map((item) => item.href), ["/settings/general"]);
  assert.deepEqual(sections.slice(1).map((group) => group.label), ["Your account", "Workspace", "Desktop", "Privacy and data"]);
  assert.deepEqual(sections.at(-1)!.items.map((item) => item.href), ["/settings/account"]);
  const win = await read("components/console/SettingsWindow.tsx");
  assert.match(win, /role="dialog"/);
  assert.match(win, /aria-modal="true"/);
  assert.match(win, /event\.key !== "Escape"/, "Escape closes it");
  assert.match(win, /className="setw-backdrop"[^>]*onMouseDown=\{onClose\}/, "a click outside closes it");
  assert.match(win, /className="icon-btn setw-close"/, "and so does its close button");
  const side = win.slice(win.indexOf('<aside className="setw-side">'), win.indexOf("</aside>"));
  assert.ok(side.indexOf('className="set-search"') < side.indexOf('className="set-me"'), "the search, then the account");
  assert.ok(side.indexOf('className="set-me"') < side.indexOf("<nav"), "then the sections");
  assert.match(side, /type="search"/);
  assert.match(side, /groups\.length === 0/);
  assert.match(win, /settingsSections\(permissions\)/);
  // Every section the list offers can be shown in the window.
  const { SETTINGS_SECTION_PATHS } = await import("@/components/console/settings-sections");
  for (const group of settingsSections(["workspace.billing.read", "workspace.members.read", "workspace.audit.read"])) {
    for (const item of group.items) assert.ok(SETTINGS_SECTION_PATHS.includes(item.href), item.href);
  }
  const css = await read("app/console.css");
  assert.match(css, /\.console \.setw-layer \{ position: fixed; inset: 0;/);
  assert.match(css, /@media \(max-width: 720px\) \{\n  \.console \.setw-layer \{ padding: 0; \}/, "full screen on a phone");
});

test("an agent's sidebar lists its pages flat, with its setup under one heading", async () => {
  const agent = await read("components/console/AgentWorkspace.tsx");
  assert.doesNotMatch(agent, /agent-tabs/, "no second row of tabs under the heading");
  assert.match(agent, /item\.heading \? <h6>/, "a heading above the setup pages");
  assert.match(agent, /aria-current=\{isActive\(item\) \? "page" : undefined\}/);
  // Both settings tabs are the one setup view, so a jump can cross between them.
  assert.match(await read("app/sales-operator/knowledge/page.tsx"), /<AgentSetupView part="knowledge" \/>/);
  assert.match(await read("app/sales-operator/agent/page.tsx"), /<AgentSetupView part="settings" \/>/);
  const setup = await read("components/sales-operator/AgentSetupView.tsx");
  assert.match(setup, /router\.push\(`\$\{SETUP_PART_HREF\[home\]\}/, "a jump to a card on the other tab opens that tab");
});

test("the Agents and Integrations pages only use classes a stylesheet defines", async () => {
  // These pages once rendered as bare text because their styles were gone.
  const css = (await Promise.all(["app/console.css", "app/settings/settings-production.css", "app/ui.css", "app/shell.css"].map(read))).join("\n");
  const defined = new Set([...css.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((match) => match[1]));
  for (const file of ["components/console/AgentsPage.tsx", "components/console/AgentCard.tsx", "components/console/IntegrationsPage.tsx", "components/console/PageHeader.tsx", "components/console/Skeleton.tsx"]) {
    const source = await read(file);
    for (const match of source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
      const names = (match[1] ?? match[2] ?? "").replace(/\$\{[^}]*\}/g, " ").split(/\s+/).filter(Boolean);
      for (const name of names) assert.ok(defined.has(name), `${file}: .${name} has no style`);
    }
  }
});

test("every Settings section shares one look: interface font, console tabs, no dark blocks", async () => {
  const css = await read("app/console.css");
  const settingsCss = await read("app/settings/settings-production.css");
  const tabs = await read("components/console/SectionTabs.tsx");
  const settingsWindow = await read("components/console/SettingsWindow.tsx");
  // Pills, table headings and section titles in the shared parts read in the interface font, as the console's own do.
  assert.match(css, /\.console :is\(\.ui-pill, \.ui-next, \.ui-section-head h2, \.ui-table th\) \{ font-family: var\(--ui\); \}/);
  // Section tabs look like the console's tabs, not like blue links.
  assert.match(css, /\.console \.ui-tab \{[^}]*color: var\(--muted\)/);
  assert.match(css, /\.console \.ui-tab\[aria-current="page"\] \{[^}]*border-bottom-color: var\(--blue\)/);
  // Inside the window the address is the page underneath, so the open tab comes from the window.
  assert.match(settingsWindow, /<SettingsAtContext\.Provider value=\{at\}>/);
  assert.match(tabs, /useSettingsAt\(\)/);
  assert.doesNotMatch(tabs, /label: "[A-Z]/);
  // The plan and profile summaries are light like every other card, and greys come from the theme.
  for (const block of [".billing-plan-summary {", ".profile-identity {"]) {
    const rules = settingsCss.split(block).slice(1).map((rest) => rest.slice(0, rest.indexOf("}")));
    assert.ok(rules.length > 0, block);
    for (const rule of rules) assert.doesNotMatch(rule, /background: var\(--yd-ink\)/, block);
  }
  assert.deepEqual([...new Set(settingsCss.match(/#[0-9a-fA-F]{6}\b/g) ?? [])], []);
});
