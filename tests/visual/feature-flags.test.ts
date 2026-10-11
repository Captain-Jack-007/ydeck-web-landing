import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import { after, before, describe, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { FEATURE_ROUTES, featureForPath, resolveFeatures, type Feature } from "@/src/lib/features";
import { STATES } from "./fixtures/mock-data";

/* --- Resolution rules, no server needed ------------------------------------ */

test("a flag is on only when its value is exactly \"true\"", () => {
  const on = resolveFeatures({ FEATURE_CONVERSATIONS: "true" });
  assert.equal(on.conversations, true);

  // Everything else is off: a typo, a quoting mistake and an unset variable
  // must all fail closed rather than quietly enabling a page.
  for (const value of ["1", "yes", "TRUE", " true", "true ", "on", "", undefined]) {
    const flags = resolveFeatures({ FEATURE_CONVERSATIONS: value as string | undefined });
    assert.equal(flags.conversations, false, `${JSON.stringify(value)} must not enable the flag`);
  }
});

test("flags are never derived from NODE_ENV", () => {
  for (const nodeEnv of ["development", "test", "production", undefined]) {
    const flags = resolveFeatures({ NODE_ENV: nodeEnv as string | undefined });
    assert.deepEqual(
      flags,
      { conversations: false, leads: false, agentSetup: false, activity: false, credits: false },
      `NODE_ENV=${nodeEnv} must not enable anything`,
    );
  }
});

test("flag names are server-only", async () => {
  const source = await fs.promises.readFile(new URL("../../src/lib/features.ts", import.meta.url), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
  // A NEXT_PUBLIC_ value is inlined into the client bundle, so the same build
  // could not be promoted with the flag flipped.
  assert.doesNotMatch(code, /NEXT_PUBLIC_FEATURE/);
  assert.match(code, /FEATURE_CONVERSATIONS/);
});

test("every gated route maps back to its feature", () => {
  for (const [feature, prefixes] of Object.entries(FEATURE_ROUTES) as [Feature, string[]][]) {
    for (const prefix of prefixes) {
      assert.equal(featureForPath(prefix), feature);
      assert.equal(featureForPath(`${prefix}/deeper/path`), feature);
    }
  }
  // Routes that are not gated must pass straight through.
  for (const open of ["/workspace", "/sales-operator/channels", "/settings/devices"]) {
    assert.equal(featureForPath(open), null, `${open} must not be gated`);
  }
});

test("the middleware matcher covers every gated route", async () => {
  const middleware = await fs.promises.readFile(new URL("../../middleware.ts", import.meta.url), "utf8");
  for (const prefixes of Object.values(FEATURE_ROUTES)) {
    for (const prefix of prefixes) {
      assert.ok(middleware.includes(`"${prefix}"`), `matcher is missing ${prefix}`);
      assert.ok(middleware.includes(`"${prefix}/:path*"`), `matcher is missing ${prefix}/:path*`);
    }
  }
  assert.match(middleware, /status: 404/);
});

/* --- Against a real server -------------------------------------------------- */

const PORT = 3103;
const BASE = `http://localhost:${PORT}`;
const BUILT = fs.existsSync(".next/BUILD_ID");

async function waitForServer(timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/workspace`);
      if (response.status === 200) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("server did not start");
}

function startServer(env: Record<string, string>): ChildProcess {
  return spawn("npx", ["next", "start", "-p", String(PORT)], {
    env: { ...process.env, ...env },
    stdio: "ignore",
  });
}

async function stopServer(server: ChildProcess | null) {
  if (!server) return;
  server.kill("SIGTERM");
  await new Promise((resolve) => setTimeout(resolve, 600));
}

/** Nav links after the shell has rendered, with the API served from fixtures. */
async function navHrefs(browser: Browser): Promise<string[]> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: "ydeck_csrf", value: "fixture", url: BASE }]);
  const page = await context.newPage();
  const state = STATES.sample;
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    let body: unknown = {};
    if (pathname === "/api/v1/auth/refresh") body = { accessToken: "fixture-token" };
    else if (pathname === "/api/v1/me") body = state.user;
    else if (pathname === "/api/v1/workspaces") body = [state.workspace];
    else if (pathname === "/api/v1/workspaces/current") {
      body = { workspace: state.workspace, membership: { role: "owner", status: "active" }, permissions: state.permissions };
    } else if (pathname === "/api/v1/account/devices") body = { devices: state.devices };
    else if (pathname === "/api/v1/account/security") body = state.security;
    else if (pathname.endsWith("/billing")) body = state.billing;
    else if (pathname.endsWith("/sales-operator/channels")) body = { connections: state.channels };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto(`${BASE}/workspace`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".nav a", { timeout: 30_000 }).catch(() => {});

  // The nav filters on permissions, and those arrive with /workspaces/current —
  // the same response that names the workspace. Reading the nav before that
  // lands shows a permission-gated item as absent when it is merely not
  // resolved yet.
  await page
    .waitForFunction(
      (name) => document.querySelector(".ws b")?.textContent?.trim() === name,
      state.workspace.name,
      { timeout: 30_000 },
    )
    .catch(() => {});
  const hrefs = await page.$$eval(".nav a", (nodes) => nodes.map((node) => node.getAttribute("href") ?? ""));
  await context.close();
  return hrefs;
}

describe("feature flags against a built server", { skip: BUILT ? false : "run `npm run build` first" }, () => {
  let browser: Browser;
  before(async () => { browser = await chromium.launch({ channel: "chrome" }); });
  after(async () => { await browser?.close(); });

  test("with flags unset, every gated route is 404 and absent from the nav", async () => {
    const server = startServer({
      FEATURE_CONVERSATIONS: "", FEATURE_LEADS: "", FEATURE_AGENT_SETUP: "", FEATURE_ACTIVITY: "",
    });
    try {
      await waitForServer();

      for (const prefixes of Object.values(FEATURE_ROUTES)) {
        for (const prefix of prefixes) {
          const response = await fetch(`${BASE}${prefix}`);
          assert.equal(response.status, 404, `${prefix} should be 404 when its flag is off`);
        }
      }

      // A route that is not gated must be unaffected.
      assert.equal((await fetch(`${BASE}/sales-operator/channels`)).status, 200);

      const hrefs = await navHrefs(browser);
      assert.ok(hrefs.length > 0, "the nav should have rendered");
      for (const prefixes of Object.values(FEATURE_ROUTES)) {
        for (const prefix of prefixes) {
          assert.ok(!hrefs.includes(prefix), `${prefix} should not be in the nav when its flag is off`);
        }
      }
      assert.ok(hrefs.includes("/sales-operator/channels"), "ungated items should still be there");
    } finally {
      await stopServer(server);
    }
  });

  test("with flags \"true\", the same build serves the routes and shows the nav", async () => {
    // The same build: these are server-only names, so no rebuild is needed to
    // promote an artefact from staging to production with a flag flipped.
    const server = startServer({
      FEATURE_CONVERSATIONS: "true", FEATURE_LEADS: "true", FEATURE_AGENT_SETUP: "true", FEATURE_ACTIVITY: "true",
    });
    try {
      await waitForServer();

      // Only the pages that exist are asserted 200; the rest are still to build.
      assert.equal((await fetch(`${BASE}/sales-operator/conversations`)).status, 200);

      const hrefs = await navHrefs(browser);
      assert.ok(hrefs.includes("/sales-operator/conversations"), "Conversations should appear in the nav");
    } finally {
      await stopServer(server);
    }
  });
});
