/**
 * Sign in as the seeded owner and visit every console page against the real
 * local API, reporting what each one actually rendered.
 *
 * TEST-ONLY and local-only: refuses a non-loopback API target.
 *
 * Screenshots land in docs/redesign/real-api/. Unlike the diff gate, this uses
 * no fixtures at all — the point is to catch the things a fixture cannot, such
 * as a response envelope the client reads wrongly.
 *
 *   npx tsx tests/smoke/visit-pages.ts
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";

const APP = process.env.YDECK_APP_URL ?? "http://localhost:3007";
const API = process.env.YDECK_API_URL ?? "http://localhost:2026";
const EMAIL = process.env.SEED_USER_EMAIL ?? "web-team@example.test";
const PASSWORD = process.env.SEED_USER_PASSWORD ?? "seed-local-9471";
const OUT = "docs/redesign/real-api";

for (const base of [APP, API]) {
  const host = new URL(base).hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error(`refusing to run against a non-local host: ${host}`);
  }
}

const PAGES: [name: string, route: string][] = [
  ["leads", "/sales-operator/leads"],
  ["activity", "/activity"],
  ["agent-setup", "/sales-operator/agent"],
  ["home", "/workspace"],
  ["conversations", "/sales-operator/conversations"],
  ["channels", "/sales-operator/channels"],
  ["desktop", "/desktop-portal"],
  ["devices", "/settings/devices"],
  ["security", "/settings/security"],
  ["profile", "/settings/profile"],
  ["account", "/settings/account"],
  ["members", "/settings/access"],
  ["billing", "/settings/billing"],
  ["plans", "/settings/plans"],
  ["invoices", "/settings/invoices"],
  ["agents", "/agents"],
];

/** Phrases that mean the page gave up, as opposed to an honest empty state. */
const BROKEN = [
  "Something went wrong",
  "could not load",
  "couldn't load",
  // Not a bare "unavailable": "Location unavailable" is legitimate copy for a
  // session with no location, and matching it reported two healthy pages as
  // broken for a day.
  "summary unavailable",
  "data is unavailable",
  "Workspace unavailable",
  "sessions unavailable",
  "Workspace context unavailable",
  "Application error",
];

async function signIn(page: Page) {
  await page.goto(`${APP}/auth/sign-in`, { waitUntil: "domcontentloaded" });
  await page.fill('input[type="email"]', EMAIL);
  await page.fill('input[type="password"]', PASSWORD);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith("/auth"), { timeout: 30_000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  const page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(String(error).slice(0, 160)));

  await signIn(page);
  if (page.url().includes("/auth/")) {
    console.log(`sign-in FAILED, still at ${page.url()}`);
    await browser.close();
    return;
  }
  console.log(`signed in as ${EMAIL}\n`);

  for (const [name, route] of PAGES) {
    consoleErrors.length = 0;
    await page.goto(`${APP}${route}`, { waitUntil: "domcontentloaded" });

    await page
      .waitForFunction(() => {
        const body = document.body.innerText;
        if (!body.trim()) return false;
        if (document.querySelector(".ui-skeleton, .account-skeleton-card, .workspace-loading")) return false;
        return !/\bChecking\b/.test(body);
      }, { timeout: 25_000 })
      .catch(() => {});
    await page.waitForTimeout(700);

    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    const broken = BROKEN.filter((phrase) => text.includes(phrase));

    // Strict checks. Looking only for error phrases let a sign-in page pass as
    // "ok": it has no error text and no skeleton, so every soft check agreed
    // the page was fine while the screenshot showed the login form.
    const landedOn = new URL(page.url()).pathname;
    const bouncedToAuth = landedOn.startsWith("/auth");
    const hasShell = await page.$(".console .side") !== null;
    const wrongRoute = !bouncedToAuth && landedOn !== route;
    const empties = await page.$$eval(".empty b, .ui-empty h3", (nodes) => nodes.map((n) => n.textContent ?? ""));

    // Grow the viewport so the whole page is captured, like the other harness.
    const needed = await page.evaluate(() => {
      const scroller = document.querySelector(".view, .ap-content");
      return scroller ? Math.min(4000, scroller.scrollHeight + 140) : 0;
    });
    if (needed > 900) await page.setViewportSize({ width: 1440, height: needed });
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    if (needed > 900) await page.setViewportSize({ width: 1440, height: 900 });

    const flags = [
      bouncedToAuth ? `NOT SIGNED IN: bounced to ${landedOn}` : "",
      wrongRoute ? `WRONG ROUTE: landed on ${landedOn}` : "",
      !hasShell && !bouncedToAuth ? "NO CONSOLE SHELL rendered" : "",
      broken.length ? `BROKEN: ${broken.join(" / ")}` : "",
      empties.length ? `empty: ${empties.join(" | ")}` : "",
      consoleErrors.length ? `js error: ${consoleErrors[0]}` : "",
    ].filter(Boolean).join("  ·  ");

    console.log(`  ${name.padEnd(14)} ${flags || "ok"}`);
  }

  await browser.close();
  console.log(`\nscreenshots -> ${OUT}`);
}

void main();
