import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { MASKS } from "./compare";

/**
 * A mask may only ever cover something that does not ship.
 *
 * The danger with excluding regions from a visual gate is that the mask starts
 * hiding a real regression. The rule that prevents it: every temporary mask
 * covers a block that is behind NEXT_PUBLIC_CONSOLE_PREVIEW, so with the flag
 * off it is not in the DOM at all — there is nothing for the mask to hide.
 */

// By dictionary key: Home names its words by key since it was translated.
const PREVIEW_ONLY_BLOCKS = [
  't("home.results.title")',
  't("home.chart.title")',
  't("home.chart.empty.title")',
];

test("every temporary mask names the server capability that will remove it", () => {
  for (const mask of MASKS) {
    if (mask.todo === null) continue;
    assert.match(mask.todo, /GET |POST /, `${mask.label}: the TODO should name an endpoint`);
    assert.ok(mask.reason.length > 40, `${mask.label}: the reason should explain what is missing`);
  }
});

test("masked blocks are rendered only behind a feature flag", async () => {
  const home = await readFile(new URL("../../components/workspace/HomeView.tsx", import.meta.url), "utf8");

  // Everything a temporary mask covers must sit behind a flag, so a build with
  // the flag off has no element under the mask.
  const previewStart = home.indexOf("{conversationsEnabled ? (");
  assert.ok(previewStart > 0, "Home should gate its analytics blocks on a flag");
  const previewEnd = home.indexOf(") : null}", previewStart);
  const guarded = home.slice(previewStart, previewEnd);

  for (const block of PREVIEW_ONLY_BLOCKS) {
    assert.ok(home.includes(block), `Home no longer renders "${block}" — update the mask list`);
    assert.ok(
      guarded.includes(block),
      `"${block}" is rendered outside the feature flag, so its mask would hide shipped UI`,
    );
  }
});

test("the data the audit showed was already available is NOT masked", async () => {
  // GET .../sales-operator/overview was being called and discarded. The waiting
  // count, the Conversations badge and the attention list come from it, so they
  // are real and must be compared rather than excluded.
  const labels = MASKS.map((mask) => mask.label.toLowerCase()).join(" ");
  for (const unmasked of ["waiting", "conversations nav", "needs attention"]) {
    assert.doesNotMatch(labels, new RegExp(unmasked), `${unmasked} is real data and must not be masked`);
  }

  const home = await readFile(new URL("../../components/workspace/HomeView.tsx", import.meta.url), "utf8");
  assert.match(home, /overviewAttentionItems\(overview/);
  assert.match(home, /overview\?\.waitingForManager/);

  const shell = await readFile(new URL("../../components/console/AppShell.tsx", import.meta.url), "utf8");
  assert.match(shell, /className="count"/);
});

test("fixed masks stay inside the viewport; movable ones are measured", () => {
  for (const mask of MASKS) {
    if (mask.box) {
      const [x, y, width, height] = mask.box;
      assert.ok(x >= 0 && y >= 0, `${mask.label}: negative origin`);
      assert.ok(x + width <= 1440, `${mask.label}: extends past the viewport width`);
      assert.ok(width > 0 && height > 0, `${mask.label}: empty box`);
      continue;
    }
    // A temporary mask is measured from the DOM, because a fixed rectangle
    // breaks as soon as anything above it changes height — and these sit below
    // a list whose height depends on the server's own text.
    assert.ok(mask.mockSelector, `${mask.label}: needs a selector in the mock`);
    assert.ok(mask.appSelector, `${mask.label}: needs a selector in the app`);
    assert.match(mask.appSelector!, /data-mask=/, `${mask.label}: mark the block explicitly in the app`);
  }
});
