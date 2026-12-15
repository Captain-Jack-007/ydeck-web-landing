import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import * as creditsApi from "@/src/api/credits";
import { translator } from "@/src/i18n/translate";
import { approxConversations, planLines, planListPrice, planMonthlyCredits } from "@/src/lib/plan-credits";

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
    "About 500 customer conversations a month",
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
  assert.deepEqual(said({ limits: { sales_monthly_credits: null } }), ["Monthly credits agreed with you", "Every channel and team member included", "All agents included"]);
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

test("a credit plan card names its credits and says channels and members are all included", () => {
  assert.deepEqual(said({
    features: { sales_operator: true, credit_topups: true },
    limits: { sales_monthly_credits: 12000, list_price_monthly_minor: 9900 },
    values: { list_price_currency: "USD" },
  } as Parameters<typeof planLines>[0]), [
    "12000 credits a month",
    "About 2000 customer conversations a month",
    "Every channel and team member included",
    "Top up credits when you need more",
    "All agents included",
  ]);
  assert.deepEqual(said({ features: { sales_operator: true }, limits: { sales_trial_credits: 300, trial_days: 14 } }), [
    "300 credits to try it",
    "About 50 customer conversations",
    "Lasts 14 days from your first connected channel",
    "Every channel and team member included",
    "All agents included",
  ]);
});

test("a plan without checkout shows its list price, and none when the server sends none", () => {
  assert.deepEqual(planListPrice({ limits: { list_price_monthly_minor: 3000 }, values: { list_price_currency: "usd" } }), { amountMinor: 3000, currency: "USD" });
  assert.deepEqual(planListPrice({ limits: { list_price_monthly_minor: 29900 } }), { amountMinor: 29900, currency: "USD" });
  assert.deepEqual(planListPrice({ limits: { list_price_monthly_minor: 9900 }, values: { list_price_currency: "<b>" } }), { amountMinor: 9900, currency: "USD" });
  assert.equal(planListPrice({ limits: { sales_monthly_credits: 3000 } }), null);
  assert.equal(planListPrice({ limits: { list_price_monthly_minor: null } }), null);
  assert.equal(planListPrice({}), null);
});

test("top-up packs show only when the plan has them, smallest first", () => {
  const pack = (id: string, credits: number) => ({ id, credits, priceMinor: credits, currency: "USD", validDays: 365 });
  assert.deepEqual(creditsApi.visiblePacks({ available: true, packs: [pack("b", 5000), pack("a", 1500), pack("z", 0)] }).map((item) => item.id), ["a", "b"]);
  assert.deepEqual(creditsApi.visiblePacks({ available: false, packs: [pack("a", 1500)] }), []);
  assert.deepEqual(creditsApi.visiblePacks(null), []);
});

test("running out says that open conversations finish and new ones wait, in every language", () => {
  assert.match(t("credits.warning.exhausted"), /finishing the conversations it's already in/);
  for (const locale of ["ru", "uz-Latn", "uz-Cyrl"] as const) {
    const other = translator(locale).t;
    assert.notEqual(other("credits.warning.exhausted"), t("credits.warning.exhausted"), locale);
    assert.notEqual(other("topups.howToBuy"), t("topups.howToBuy"), locale);
  }
  assert.equal(translator("ru").tn("topups.validDays", 365, { count: "365" }), "Действует 365 дней");
});

test("the plans page lists top-up packs and shows list prices before checkout exists", async () => {
  const page = await readFile(new URL("../app/settings/plans/page.tsx", import.meta.url), "utf8");
  assert.match(page, /planListPrice\(plan\)/);
  assert.match(page, /<TopUpPacksPanel \/>/);
  const panel = await readFile(new URL("../components/console/TopUpPacksPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /topups\.howToBuy/);
  assert.match(panel, /visiblePacks/);
});

test("learning company knowledge is named and priced per part in Billing", () => {
  const { t } = translator("en");
  assert.equal(t(creditsApi.creditPurposeKey("knowledge_extraction")), "Learning company knowledge");
  assert.equal(t(creditsApi.creditPurposeKey("knowledge_interview")), "Questions about your company");
  assert.ok(creditsApi.PER_PART_PURPOSES.includes("knowledge_extraction"));
  assert.ok(!creditsApi.PER_PART_PURPOSES.includes("agent_reply"));
  const listed = creditsApi.chargedPrices([
    { purpose: "agent_reply", product: "sales_agent", credits: 1, heavyCredits: 2, heavyInputTokenThreshold: 30000, version: 1 },
    { purpose: "knowledge_extraction", product: "sales_agent", credits: 5, heavyCredits: null, heavyInputTokenThreshold: null, version: 1 },
    { purpose: "knowledge_interview", product: "sales_agent", credits: 0, heavyCredits: null, heavyInputTokenThreshold: null, version: 1 },
  ] as creditsApi.CreditPrice[]).map((price) => price.purpose);
  assert.deepEqual(listed, ["knowledge_extraction", "agent_reply"], "the free interview questions stay off the list");
});

test("a source left unread for lack of credits says so", async () => {
  const { sourceStatus } = await import("@/src/api/sales-operator/knowledge");
  const base = { state: "ready", extractionStatus: "ready", activeState: "active", approvalStatus: "pending_review" };
  const unread = sourceStatus({ ...base, companyExtraction: { status: "failed", factCount: 0, errorCode: "CREDITS_EXHAUSTED", completedAt: null } } as never);
  assert.deepEqual(unread, { label: "knowledge.status.noCredits", tone: "warn" });
  const read = sourceStatus({ ...base, companyExtraction: { status: "ready", factCount: 3, errorCode: null, completedAt: null } } as never);
  assert.equal(read.label, "knowledge.status.needsReview");
});

test("som prices show in whole som in the console's language", async () => {
  const { formatCurrencyMinor } = await import("@/src/lib/format");
  assert.equal(formatCurrencyMinor(150_000_00, "UZS", "uz-Latn").replace(/\s/gu, " "), "150 000 soʻm");
  assert.equal(formatCurrencyMinor(150_000_00, "UZS", "ru").replace(/\s/gu, " "), "150 000 UZS");
  assert.ok(!formatCurrencyMinor(2_240_000_00, "UZS", "en").includes("."), "no tiyin");
  assert.equal(formatCurrencyMinor(3000, "USD", "en"), "US$30.00");
});

test("plan cards estimate customer conversations from a typical 6-reply conversation, rounded down", () => {
  assert.equal(approxConversations(300), 50);
  assert.equal(approxConversations(3000), 500);
  assert.equal(approxConversations(12000), 2000);
  assert.equal(approxConversations(45000), 7500);
  assert.equal(approxConversations(10000), 1600);
  assert.equal(approxConversations(5), 0);
  // No estimate line when the credits cover no conversation at all.
  assert.deepEqual(said({ limits: { sales_monthly_credits: 5 } }).filter((line) => line.includes("conversation")), []);
});

test("a price charged by length says so instead of a fixed number", async () => {
  const panel = await readFile(new URL("../components/console/CreditsPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /credits\.prices\.byUsage/);
  assert.match(panel, /credits\.prices\.about/);
  assert.equal(t("credits.prices.about", { credits: "1 credit" }), "About 1 credit");
});
