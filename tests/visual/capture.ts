/**
 * Visual capture harness.
 *
 * TEST-ONLY. Renders every console route in every state we care about, in both
 * themes and at two widths, by intercepting /api/v1/* with page.route() and
 * answering from tests/visual/fixtures.
 *
 * Because the interception happens in the browser context, the app never
 * reaches a real backend: no account, no credentials and no database are
 * involved, and nothing can be written to anyone's data.
 *
 * Run it against a PRODUCTION build, not `next dev`. In dev, RSC streaming and
 * on-demand recompilation make request timing non-deterministic and the app
 * intermittently never leaves its loading state. `next start` is stable.
 *
 * Usage:
 *   npm run build && npx next start -p 3010
 *   VISUAL_BASE_URL=http://localhost:3010 npx tsx tests/visual/capture.ts \
 *     [--out docs/redesign/after] [--only home]
 *
 * Output: <out>/<route>__<state>__<theme>__<width>.png
 */

import { chromium, type Browser, type Page, type Route } from "playwright";
import fs from "node:fs";
import path from "node:path";
import * as fx from "./fixtures";

const BASE = process.env.VISUAL_BASE_URL ?? "http://localhost:3005";
const argv = process.argv.slice(2);
const argOf = (flag: string) => {
  const i = argv.indexOf(flag);
  return i === -1 ? null : argv[i + 1];
};
const OUT = argOf("--out") ?? "docs/redesign/after";
const ONLY = argOf("--only");

type Overrides = Record<string, unknown>;

/** One capture: a route, plus the API responses that produce the state. */
type Scenario = {
  name: string;
  route: string;
  state: string;
  api?: Overrides;
  /** Run after load, e.g. to open a dialog before shooting. */
  prepare?: (page: Page) => Promise<void>;
};

const defaults: Overrides = {
  "/api/v1/auth/refresh": { accessToken: "fixture-token" },
  "/api/v1/me": fx.user,
  "/api/v1/workspaces": [fx.workspace],
  "/api/v1/workspaces/current": {
    workspace: fx.workspace,
    membership: { role: "owner", status: "active" },
    permissions: fx.permissions.owner,
  },
  "/api/v1/plans": [],
  "/api/v1/account/devices": { devices: fx.devices.single },
  "/api/v1/account/sessions": { sessions: fx.sessions.many },
  "/api/v1/account/security": fx.security.verified,
  "/api/v1/account/profile": fx.user,
  billing: fx.billing.free,
  channels: { connections: fx.channels.connected },
  members: { members: fx.members.team },
  invoices: fx.invoices.some,
};

/**
 * Resolve a request to fixture data. Suffix keys ("billing", "channels") are
 * used for the workspace-scoped endpoints whose paths contain an id.
 */
function respond(url: string, overrides: Overrides): unknown {
  const { pathname } = new URL(url);
  const merged = { ...defaults, ...overrides };

  if (pathname in merged) return merged[pathname];
  if (pathname.endsWith("/billing")) return merged.billing;
  if (pathname.endsWith("/members")) return merged.members;
  if (pathname.includes("/invoices")) return merged.invoices;
  if (pathname.endsWith("/sales-operator/channels")) return merged.channels;
  if (pathname.includes("/sales-operator/")) return {};
  return {};
}

const scenarios: Scenario[] = [
  /* The four Home states the redesign is reviewed against. Named after the
     mock's own "Mock states" toggle so a screenshot can be put next to the
     matching mock view without translating the label. */

  // (a) A workspace at the start: no channel, nothing paired, no teammate. Two
  //     of five steps done, so the checklist leads and there are no faults.
  { name: "home", route: "/workspace", state: "your-current-state", api: {
    channels: { connections: fx.channels.empty },
    "/api/v1/account/devices": { devices: fx.devices.none },
    members: { members: fx.members.solo },
  } },

  // (b) Setup finished and the channel healthy: checklist gone, agent on shift.
  { name: "home", route: "/workspace", state: "all-done", api: {
    channels: { connections: fx.channels.connected },
    "/api/v1/account/devices": { devices: fx.devices.single },
    members: { members: fx.members.team },
    billing: fx.billing.paid,
  } },

  // (c) Channel reporting a fault.
  { name: "home", route: "/workspace", state: "channel-error", api: {
    channels: { connections: fx.channels.errored },
    "/api/v1/account/devices": { devices: fx.devices.single },
    members: { members: fx.members.team },
    billing: fx.billing.paid,
  } },

  // (d) Authorization inside the expiry window.
  { name: "home", route: "/workspace", state: "auth-expiring", api: {
    channels: { connections: fx.channels.expiring },
    "/api/v1/account/devices": { devices: fx.devices.single },
    members: { members: fx.members.team },
    billing: fx.billing.paid,
  } },

  // Duplicate pairings, which the Desktop card should offer to tidy up.
  { name: "home", route: "/workspace", state: "repeat-pairings", api: {
    "/api/v1/account/devices": { devices: fx.devices.repeatPairings },
    members: { members: fx.members.team },
  } },

  { name: "channels", route: "/sales-operator/channels", state: "connected" },
  { name: "channels", route: "/sales-operator/channels", state: "expiring", api: { channels: { connections: fx.channels.expiring } } },
  { name: "channels", route: "/sales-operator/channels", state: "error", api: { channels: { connections: fx.channels.errored } } },
  { name: "channels", route: "/sales-operator/channels", state: "paused", api: { channels: { connections: fx.channels.paused } } },
  { name: "channels", route: "/sales-operator/channels", state: "empty", api: { channels: { connections: fx.channels.empty } } },
  { name: "channels", route: "/sales-operator/channels", state: "flag-off", api: { billing: fx.billing.instagramDisabled } },
  { name: "channels", route: "/sales-operator/channels", state: "no-permission", api: { "/api/v1/workspaces/current": { workspace: fx.workspace, membership: { role: "member", status: "active" }, permissions: fx.permissions.readOnly } } },

  { name: "devices", route: "/settings/devices", state: "repeat-pairings", api: { "/api/v1/account/devices": { devices: fx.devices.repeatPairings } } },
  { name: "devices", route: "/settings/devices", state: "empty", api: { "/api/v1/account/devices": { devices: fx.devices.none } } },

  { name: "security", route: "/settings/security", state: "many-sessions" },
  { name: "agents", route: "/agents", state: "default" },
  { name: "integrations", route: "/integrations", state: "default" },
  { name: "desktop", route: "/desktop-portal", state: "default" },
  { name: "profile", route: "/settings/profile", state: "default" },
  { name: "members", route: "/settings/access", state: "default" },
  { name: "billing", route: "/settings/billing", state: "paid", api: { billing: fx.billing.paid } },
  { name: "plans", route: "/settings/plans", state: "default" },
  { name: "invoices", route: "/settings/invoices", state: "some" },
  { name: "invoices", route: "/settings/invoices", state: "empty", api: { invoices: fx.invoices.empty } },
];

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

async function capture(browser: Browser, scenario: Scenario, theme: "light" | "dark", viewport: { width: number; height: number }) {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    deviceScaleFactor: 1,

  });

  // The client reads this cookie as "a session may exist" before it will even
  // attempt a refresh. addCookies(url) is more reliable than storageState here.
  await context.addCookies([{ name: "ydeck_csrf", value: "fixture", url: BASE }]);

  const page = await context.newPage();

  // Intercept ONLY the API. A broader pattern (even one that calls continue())
  // routes every script and RSC payload through Playwright and breaks Next's
  // streaming, which leaves the app stuck on its loading state.
  await page.route("**/api/v1/**", async (route: Route) => {
    const body = respond(route.request().url(), scenario.api ?? {});
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto(`${BASE}${scenario.route}`, { waitUntil: "domcontentloaded" }).catch(() => {});

  // Wait for the page to settle rather than guessing a duration: a fixed delay
  // captured half-loaded states that looked like real empty states.
  await page
    .waitForFunction(
      () => {
        const body = document.body.innerText;
        if (!body.trim()) return false;
        if (document.querySelector(".ui-skeleton, .account-skeleton-card, .workspace-loading")) return false;
        // "Checking" means a provider has not resolved yet.
        return !/\bChecking\b/.test(body);
      },
      // The provider chain is sequential (refresh -> me -> current workspace ->
      // list -> billing/channels), and each hop goes through route
      // interception. 15s was close enough to the real settle time that a
      // loaded machine produced half-rendered screenshots.
      { timeout: 30_000 },
    )
    .catch(() => {});
  await page.waitForTimeout(600);
  if (scenario.prepare) await scenario.prepare(page);

  const file = path.join(OUT, `${scenario.name}__${scenario.state}__${theme}__${viewport.width}.png`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // The shell is a fixed-height app layout (height:100dvh, overflow:hidden) and
  // scrolls inside .ap-content, so fullPage is meaningless here and hangs.
  // Grow the viewport instead when the content is taller than the window.
  const needed = await page.evaluate(() => {
    const scroller = document.querySelector(".ap-content");
    return scroller ? Math.min(4000, scroller.scrollHeight + 140) : 0;
  });
  if (needed > viewport.height) {
    await page.setViewportSize({ width: viewport.width, height: needed });
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: file, timeout: 20_000 });

  // Catch the failures that are easy to miss in a thumbnail. "Did the app
  // render at all" has to be one of them: a dead server produces a browser
  // error page, which has no overflow and no redirect and would otherwise be
  // reported as a clean pass.
  const checks = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    rendered: Boolean(document.querySelector(".ap, .auth-page, .yd")),
    stillLoading: Boolean(document.querySelector(".ui-skeleton, .account-skeleton-card, .workspace-loading")),
  }));
  const signedOut = page.url().includes("/auth/sign-in");

  await context.close();
  return { file, ...checks, signedOut };
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const picked = ONLY ? scenarios.filter((s) => s.name === ONLY) : scenarios;
  let shots = 0;
  const problems: string[] = [];

  for (const scenario of picked) {
    for (const theme of ["light", "dark"] as const) {
      for (const viewport of VIEWPORTS) {
        const { file, overflow, rendered, stillLoading, signedOut } = await capture(browser, scenario, theme, viewport);
        shots++;
        const name = path.basename(file);
        if (!rendered) problems.push(`${name} — app did not render (server down, or an error page)`);
        if (signedOut) problems.push(`${name} — redirected to sign-in (interception did not satisfy auth)`);
        if (stillLoading) problems.push(`${name} — captured mid-load`);
        if (overflow) problems.push(`${name} — horizontal overflow`);
      }
    }
    process.stdout.write(`  ${scenario.name}__${scenario.state}\n`);
  }

  await browser.close();
  console.log(`\n${shots} screenshots -> ${OUT}`);
  if (problems.length) {
    console.log(`\n${problems.length} problem(s):`);
    problems.forEach((p) => console.log(`  ${p}`));
    process.exitCode = 1;
  } else {
    console.log("no sign-in redirects, no horizontal overflow");
  }
}

main();
