/**
 * Screenshot the approved mock's Home view, one file per reviewed state.
 *
 * TEST-ONLY. Produces the left-hand side of the side-by-side comparison, so the
 * implementation is checked against the mock as rendered rather than against a
 * reading of its source. The mock drives itself from an in-page state object and
 * exposes "Mock states" buttons, so each state is reached by clicking them.
 *
 *   npx tsx tests/visual/capture-mock.ts [--out docs/redesign/mock]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";

const OUT = (() => {
  const index = process.argv.indexOf("--out");
  return index > 0 ? process.argv[index + 1] : "docs/redesign/mock";
})();

const MOCK = `file://${path.resolve("docs/redesign/ydeck-console.html")}`;

/** Each state is the set of mock toggles that produces it. */
const STATES: { name: string; set: Record<string, string> }[] = [
  { name: "your-current-state", set: { wsKey: "new" } },
  { name: "all-done", set: { wsKey: "sample", ch: "healthy" } },
  { name: "channel-error", set: { wsKey: "sample", ch: "error" } },
  { name: "auth-expiring", set: { wsKey: "sample", ch: "expiring" } },
];

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

/** The panel is toggled by the `hidden` attribute, so it must be open to click. */
async function setPanel(page: Page, open: boolean) {
  await page.evaluate((isOpen) => {
    const panel = document.querySelector<HTMLElement>(".mock-panel");
    const button = document.querySelector<HTMLElement>(".mock-btn");
    if (panel) panel.hidden = !isOpen;
    if (button) button.style.visibility = isOpen ? "" : "hidden";
  }, open);
}

async function applyState(page: Page, set: Record<string, string>) {
  await setPanel(page, true);
  for (const [key, value] of Object.entries(set)) {
    const button = page.locator(`button[data-act="mock"][data-k="${key}"][data-v="${value}"]`);
    if (await button.count()) await button.first().click();
  }
  // The mock re-renders synchronously on click; this is for web-font settling.
  await page.waitForTimeout(250);
}

async function main() {
  // Installed Chrome, matching tests/visual/capture.ts: the bundled headless
  // shell is not downloaded here, and both sides of the comparison must render
  // in the same engine for the screenshots to be worth putting next to each other.
  const browser = await chromium.launch({ channel: "chrome" });
  let written = 0;

  for (const theme of ["light", "dark"] as const) {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({ viewport, colorScheme: theme, deviceScaleFactor: 1 });
      const page = await context.newPage();
      await page.goto(MOCK, { waitUntil: "load" });

      for (const state of STATES) {
        // Home every time: a previous state may have navigated elsewhere.
        await page.evaluate(() => { window.location.hash = "#home"; });
        await applyState(page, state.set);

        // The panel and its launcher are review aids, not part of the design.
        await setPanel(page, false);

        const file = path.join(OUT, `home__${state.name}__${theme}__${viewport.width}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });

        const needed = await page.evaluate(() => {
          const scroller = document.querySelector(".view");
          return scroller ? Math.min(4000, scroller.scrollHeight + 140) : 0;
        });
        if (needed > viewport.height) await page.setViewportSize({ width: viewport.width, height: needed });

        await page.screenshot({ path: file });
        if (needed > viewport.height) await page.setViewportSize(viewport);
        written += 1;
        console.log(`  ${path.basename(file)}`);
      }

      await context.close();
    }
  }

  await browser.close();
  console.log(`wrote ${written} mock screenshots to ${OUT}`);
}

void main();
