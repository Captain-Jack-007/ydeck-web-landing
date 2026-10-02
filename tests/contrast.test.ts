import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

/**
 * Contrast is a property of the palette, so it is checked against the palette
 * rather than against screenshots. Both failures this guards were real and
 * invisible to review: the control border sat at 1.51:1, and the dark focus
 * ring at 2.13:1 — on a keyboard, that ring is the only indication of where you
 * are on the page.
 */

function relativeLuminance(hex: string) {
  const channel = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((offset) => channel(parseInt(hex.slice(offset, offset + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [high, low] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

async function palette() {
  const css = await readFile(new URL("../app/tokens.css", import.meta.url), "utf8");

  const read = (start: string) => {
    const from = css.indexOf(start);
    assert.ok(from >= 0, `missing token block: ${start}`);
    const to = css.indexOf("\n}", from);
    const tokens: Record<string, string> = {};
    for (const [, name, value] of css.slice(from, to).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
      tokens[name] = value;
    }
    return tokens;
  };

  return { light: read(":root {"), dark: read(':root[data-theme="dark"] {') };
}

/** [foreground, background, minimum, what it is] */
const PAIRS: [string, string, number, string][] = [
  // 1.4.3 — text.
  ["yd-ink", "yd-bg", 4.5, "body text on the page"],
  ["yd-ink", "yd-surface", 4.5, "body text on a card"],
  ["yd-muted", "yd-bg", 4.5, "secondary text on the page"],
  ["yd-muted", "yd-surface", 4.5, "secondary text on a card"],
  ["yd-muted", "yd-surface-subtle", 4.5, "secondary text on hover"],
  ["yd-ok", "yd-ok-bg", 4.5, "ok pill"],
  ["yd-warn", "yd-warn-bg", 4.5, "warn pill"],
  ["yd-crit", "yd-crit-bg", 4.5, "crit pill"],
  ["yd-info", "yd-info-bg", 4.5, "info pill"],
  ["yd-idle", "yd-idle-bg", 4.5, "idle pill"],

  // 1.4.11 — the boundary of a control, and the focus indicator.
  ["yd-line-control", "yd-surface", 3.0, "input border on a card"],
  ["yd-line-control", "yd-bg", 3.0, "input border on the page"],
  ["yd-line-control", "yd-surface-sunken", 3.0, "input border on a sunken panel"],
  ["yd-focus", "yd-surface", 3.0, "focus ring on a card"],
  ["yd-focus", "yd-bg", 3.0, "focus ring on the page"],
];

for (const theme of ["light", "dark"] as const) {
  test(`${theme} palette meets WCAG AA`, async () => {
    const tokens = (await palette())[theme];
    for (const [fg, bg, minimum, label] of PAIRS) {
      const a = tokens[fg];
      const b = tokens[bg];
      assert.ok(a, `${theme}: --${fg} is not defined`);
      assert.ok(b, `${theme}: --${bg} is not defined`);
      const ratio = contrast(a, b);
      assert.ok(
        ratio >= minimum,
        `${theme}: ${label} is ${ratio.toFixed(2)}:1 (${a} on ${b}), needs ${minimum}:1`,
      );
    }
  });
}

test("focus rings use the theme-aware focus token, not the brand fill", async () => {
  // The brand blue is a fill colour. It passes on a light page and fails on the
  // dark surface, so the ring must come from a token each theme redefines.
  for (const file of ["../app/ui.css", "../app/shell.css", "../app/console.css", "../app/account.css"]) {
    const css = await readFile(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(css, /outline:[^;]*var\(--yd-accent\)/, `${file} uses the brand fill as a focus ring`);
  }
});

test("both themes define every token the other does", async () => {
  // A token defined only in light silently falls back to the light value in
  // dark mode, which is how a palette drifts out of contrast without a change
  // to any colour.
  const { light, dark } = await palette();
  const missing = Object.keys(dark).filter((name) => !(name in light));
  assert.deepEqual(missing, [], "dark defines tokens light does not");
});
