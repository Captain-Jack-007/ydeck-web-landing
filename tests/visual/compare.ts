/**
 * Visual diff gate: the app against the approved mock.
 *
 * TEST-ONLY. For each screen and mock state this renders the mock route and the
 * app route side by side at the same size with the same data, compares them
 * pixel by pixel, and writes a mock | app | diff strip to docs/redesign/diff/.
 *
 * The mock is the source for console layout, so this is the thing that decides
 * whether a screen is done. A screen passes at <= 3% differing pixels.
 *
 * Two regions are excluded because the app deliberately does not have them:
 * the top-bar search box (no search endpoint) and the avatar (real initials).
 *
 *   npx tsx tests/visual/compare.ts [--only desktop] [--threshold 3]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page, type Route } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { STATES } from "./fixtures/mock-data";

const BASE = process.env.YDECK_BASE_URL ?? "http://localhost:3005";
const MOCK = `file://${path.resolve("docs/redesign/ydeck-console.html")}`;
const OUT = "docs/redesign/diff";
const VIEWPORT = { width: 1440, height: 900 };

/** The mock's own "now". Fixture timestamps are relative to this instant, and
 *  the timezone is pinned so the greeting does not depend on the machine. */
const FIXED_TIME = new Date("2026-10-01T14:30:00.000Z");
const TIMEZONE = "UTC";

const arg = (flag: string) => {
  const index = process.argv.indexOf(flag);
  return index > 0 ? process.argv[index + 1] : undefined;
};
const ONLY = arg("--only");
const THRESHOLD = Number(arg("--threshold") ?? 3);

/** A screen: where it lives in each, and which mock states to compare. */
type Screen = {
  name: string;
  /** The mock's hash route. */
  hash: string;
  /** The app's path. */
  route: string;
  states: string[];
};

const SCREENS: Screen[] = [
  { name: "desktop", hash: "#desktop", route: "/desktop-portal", states: ["new", "sample"] },
  { name: "home", hash: "#home", route: "/workspace", states: ["new", "sample"] },
  { name: "channels", hash: "#channels", route: "/sales-operator/channels", states: ["new", "sample"] },
  { name: "devices", hash: "#devices", route: "/settings/devices", states: ["new", "sample"] },
  { name: "security", hash: "#security", route: "/settings/security", states: ["new", "sample"] },
  { name: "agents", hash: "#agents", route: "/agents", states: ["sample"] },
  { name: "members", hash: "#members", route: "/settings/access", states: ["sample"] },
  { name: "billing", hash: "#billing", route: "/settings/billing", states: ["sample"] },
  { name: "profile", hash: "#profile", route: "/settings/profile", states: ["sample"] },
];

/**
 * Regions the app deliberately differs in, as [x, y, width, height] at 1440
 * wide. Each one is a decision recorded in the report, not a tolerance.
 */
const MASKS: [number, number, number, number][] = [
  // Top-bar search: there is no search endpoint.
  [1100, 8, 290, 48],
  // Account avatar: the mock shows "SS", the app shows real initials.
  [1370, 8, 60, 48],
];

function apiResponse(pathname: string, state: typeof STATES[string]): unknown {
  if (pathname === "/api/v1/auth/refresh") return { accessToken: "fixture-token" };
  if (pathname === "/api/v1/me") return state.user;
  if (pathname === "/api/v1/workspaces") return [state.workspace];
  if (pathname === "/api/v1/workspaces/current") {
    return {
      workspace: state.workspace,
      membership: { role: state.workspace.role, status: "active" },
      permissions: state.permissions,
    };
  }
  if (pathname === "/api/v1/plans") return [];
  if (pathname === "/api/v1/account/devices") return { devices: state.devices };
  if (pathname === "/api/v1/account/sessions") return { sessions: state.sessions };
  if (pathname === "/api/v1/account/security") return state.security;
  if (pathname === "/api/v1/account/profile") return state.user;
  if (pathname.endsWith("/billing")) return state.billing;
  if (pathname.endsWith("/members")) return { members: state.members };
  if (pathname.includes("/invoices")) return state.invoices;
  if (pathname.endsWith("/sales-operator/channels")) return { connections: state.channels };
  return {};
}

/** Fonts settled, motion off, caret hidden — anything that moves is noise. */
const FREEZE = `
  *, *::before, *::after {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    caret-color: transparent !important;
  }
`;

async function shootMock(browser: Browser, screen: Screen, stateKey: string) {
  const context = await browser.newContext({
    viewport: VIEWPORT, colorScheme: "light", deviceScaleFactor: 1, timezoneId: TIMEZONE,
  });
  const page = await context.newPage();
  await page.goto(MOCK, { waitUntil: "load" });
  await page.addStyleTag({ content: FREEZE });

  // Drive the mock through its own controls rather than its internals.
  await page.evaluate((key) => {
    const panel = document.querySelector<HTMLElement>(".mock-panel");
    if (panel) panel.hidden = false;
    document.querySelector<HTMLElement>(`button[data-act="mock"][data-k="wsKey"][data-v="${key}"]`)?.click();
  }, stateKey);
  await page.evaluate((hash) => { window.location.hash = hash; }, screen.hash);
  await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(".mock-panel");
    if (panel) panel.hidden = true;
    const button = document.querySelector<HTMLElement>(".mock-btn");
    if (button) button.style.visibility = "hidden";
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  const buffer = await page.screenshot();
  await context.close();
  return buffer;
}

async function shootApp(browser: Browser, screen: Screen, stateKey: string) {
  const state = STATES[stateKey];
  const context = await browser.newContext({
    viewport: VIEWPORT, colorScheme: "light", deviceScaleFactor: 1, timezoneId: TIMEZONE,
  });
  await context.addCookies([{ name: "ydeck_csrf", value: "fixture", url: BASE }]);
  const page = await context.newPage();

  // The mock is written as "Good afternoon"; the app greets by the real clock,
  // so without this the comparison fails differently depending on when it runs.
  // Fixture timestamps are relative to this same instant.
  await page.clock.install({ time: FIXED_TIME });

  // Only the API. A broader pattern routes RSC payloads through Playwright and
  // leaves the app stuck loading.
  await page.route("**/api/v1/**", async (route: Route) => {
    const { pathname } = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(apiResponse(pathname, state)),
    });
  });

  await page.goto(`${BASE}${screen.route}`, { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.addStyleTag({ content: FREEZE });
  await settle(page);

  const buffer = await page.screenshot();
  await context.close();
  return buffer;
}

async function settle(page: Page) {
  await page
    .waitForFunction(
      () => {
        const body = document.body.innerText;
        if (!body.trim()) return false;
        if (document.querySelector(".ui-skeleton, .account-skeleton-card, .workspace-loading")) return false;
        return !/\bChecking\b/.test(body);
      },
      { timeout: 30_000 },
    )
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

function maskRegions(png: PNG) {
  for (const [x, y, width, height] of MASKS) {
    for (let row = y; row < Math.min(y + height, png.height); row += 1) {
      for (let column = x; column < Math.min(x + width, png.width); column += 1) {
        const index = (png.width * row + column) << 2;
        png.data[index] = 0;
        png.data[index + 1] = 0;
        png.data[index + 2] = 0;
        png.data[index + 3] = 255;
      }
    }
  }
}

function compare(mockBuffer: Buffer, appBuffer: Buffer, file: string) {
  const mock = PNG.sync.read(mockBuffer);
  const app = PNG.sync.read(appBuffer);
  const width = Math.min(mock.width, app.width);
  const height = Math.min(mock.height, app.height);

  // Crop both to the common area so a height difference does not read as a
  // total mismatch; the size difference is reported separately.
  const crop = (source: PNG) => {
    const target = new PNG({ width, height });
    PNG.bitblt(source, target, 0, 0, width, height, 0, 0);
    return target;
  };
  const left = crop(mock);
  const right = crop(app);
  maskRegions(left);
  maskRegions(right);

  const diff = new PNG({ width, height });
  const differing = pixelmatch(left.data, right.data, diff.data, width, height, {
    threshold: 0.12,
    includeAA: false,
  });

  // mock | app | diff, side by side.
  const strip = new PNG({ width: width * 3 + 24, height });
  strip.data.fill(255);
  PNG.bitblt(left, strip, 0, 0, width, height, 0, 0);
  PNG.bitblt(right, strip, 0, 0, width, height, width + 12, 0);
  PNG.bitblt(diff, strip, 0, 0, width, height, width * 2 + 24, 0);

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(strip));

  return {
    percent: (differing / (width * height)) * 100,
    mockHeight: mock.height,
    appHeight: app.height,
  };
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const screens = ONLY ? SCREENS.filter((screen) => screen.name === ONLY) : SCREENS;
  const results: { screen: string; state: string; percent: number; file: string; note: string }[] = [];

  for (const screen of screens) {
    for (const state of screen.states) {
      const mockShot = await shootMock(browser, screen, state);
      const appShot = await shootApp(browser, screen, state);
      const file = path.join(OUT, `${screen.name}__${state}.png`);
      const { percent, mockHeight, appHeight } = compare(mockShot, appShot, file);
      const note = mockHeight === appHeight ? "" : ` (mock ${mockHeight}px tall, app ${appHeight}px)`;
      results.push({ screen: screen.name, state, percent, file, note });
      console.log(`  ${screen.name} / ${state}: ${percent.toFixed(2)}% -> ${file}${note}`);
    }
  }

  await browser.close();

  const failed = results.filter((result) => result.percent > THRESHOLD);
  console.log(`\n${results.length} comparisons, gate ${THRESHOLD}%`);
  if (failed.length) {
    console.log("OVER THRESHOLD:");
    for (const result of failed) console.log(`  ${result.screen} / ${result.state}: ${result.percent.toFixed(2)}%`);
    process.exitCode = 1;
  } else {
    console.log("all screens within threshold");
  }
}

void main();
