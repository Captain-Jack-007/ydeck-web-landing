import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import * as creditsApi from "@/src/api/credits";
import { translator } from "@/src/i18n/translate";
import { planLines, planMonthlyCredits } from "@/src/lib/plan-credits";

const { t, tn } = translator("en");
const said = (plan: Parameters<typeof planLines>[0]) =>
  planLines(plan).map((line) => ("plural" in line ? tn(line.plural, line.count) : t(line.key)));

test("a plan card names its credits, channels and members, never slides or report limits", () => {
  const lines = said({
    features: { sales_operator: true, pptx_export: true, visual_qa: true, credit_topups: true },
    limits: { monthly_slides: 500, max_slides_per_deck: 50, sales_monthly_credits: 3000, sales_channels: 3, team_members: 1 },
  });
  assert.deepEqual(lines, [
    "3000 credits a month",
    "3 connected channels",
    "1 team member",
    "Top up credits when you need more",
    "All agents included",
  ]);
  assert.ok(!lines.some((line) => /slide|pptx|visual/i.test(line)));
});

test("a plan the server sends without credits shows none, not an invented number", () => {
  const plan = { features: { sales_operator: true }, limits: { monthly_slides: 50, team_members: 1 } };
  assert.equal(planMonthlyCredits(plan), null);
  assert.deepEqual(said(plan), ["1 team member", "All agents included"]);
  assert.deepEqual(said({ limits: { sales_monthly_credits: null } }), ["Monthly credits agreed with you", "All agents included"]);
});

test("the price list shows what spends credits, largest first", () => {
  const base = { product: "sales_agent", heavyCredits: null, heavyInputTokenThreshold: null, version: 1, effectiveFrom: "2026-01-01T00:00:00.000Z" };
  const prices = creditsApi.chargedPrices([
    { ...base, purpose: "agent_reply", credits: 1, heavyCredits: 2, heavyInputTokenThreshold: 30000 },
    { ...base, purpose: "agent_draft", credits: 0 },
    { ...base, purpose: "test_chat", credits: 0 },
    { ...base, purpose: "operator_talk", product: "sales_operator", credits: 5 },
    { ...base, purpose: "daily_report", product: "sales_operator", credits: 10 },
  ]);
  assert.deepEqual(prices.map((price) => price.purpose), ["operator_talk", "agent_reply"]);
});

test("the credits meter is real figures only: charged credits against a plan allowance", () => {
  assert.deepEqual(creditsApi.creditsMeter({ mode: "enforce", allowance: 3000, balance: 1800 }), { used: 1200, limit: 3000 });
  // Top-ups can lift the balance above the allowance: used never goes negative.
  assert.deepEqual(creditsApi.creditsMeter({ mode: "enforce", allowance: 3000, balance: 4500 }), { used: 0, limit: 3000 });
  assert.equal(creditsApi.creditsMeter({ mode: "audit", allowance: 3000, balance: 0 }), null);
  assert.equal(creditsApi.creditsMeter({ mode: "off", allowance: 0, balance: 0 }), null);
  assert.equal(creditsApi.creditsMeter({ mode: "enforce", allowance: 0, balance: 40 }), null);
  assert.equal(creditsApi.creditsMeter(null), null);
});

test("Billing's credits section is always there, and says plainly when charging has not started", async () => {
  const panel = await readFile(new URL("../components/console/CreditsPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /credits\.notStarted\.title/);
  assert.match(panel, /credits\.error\.title/);
  assert.match(panel, /credits\.prices\.title/);
  // Would-be figures stay behind the same rule as before.
  assert.match(panel, /creditsPanelVisible\(next\)/);
  assert.equal(t("credits.notStarted.badge"), "Not charged yet");
});
