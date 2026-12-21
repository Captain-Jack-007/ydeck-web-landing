import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as billingApi from "@/src/api/billing";
import { isAllowedBillingUrl } from "@/src/lib/billing-url";

test("Payme and Click payment pages are allowed redirects; look-alikes are not", () => {
  assert.equal(isAllowedBillingUrl("https://checkout.paycom.uz/bT01ZTczMGU4ZTBiODUyYTQxN2FhNDljZWI="), true);
  assert.equal(isAllowedBillingUrl("https://checkout.test.paycom.uz/bT0x"), true);
  assert.equal(isAllowedBillingUrl("https://my.click.uz/services/pay?service_id=1"), true);
  assert.equal(isAllowedBillingUrl("http://my.click.uz/services/pay"), false);
  assert.equal(isAllowedBillingUrl("https://paycom.uz.evil.example/pay"), false);
  assert.equal(isAllowedBillingUrl("https://myclick.uz/services/pay"), false);
});

test("the summary's Payme and Click part reads safely from any server", () => {
  assert.deepEqual(billingApi.localPaymentsOf(null), { providers: [], canPay: false, prepaid: null });
  assert.deepEqual(billingApi.localPaymentsOf({}), { providers: [], canPay: false, prepaid: null }, "a server without them");
  assert.deepEqual(
    billingApi.localPaymentsOf({ localPayments: { providers: ["payme", "stripe", "click"], canPay: true, prepaid: null } }),
    { providers: ["payme", "click"], canPay: true, prepaid: null },
  );
  assert.equal(billingApi.localPaymentsOf({ localPayments: { providers: [], canPay: true } }).canPay, false, "nothing to pay with");
});

test("the return page: paid and granted is done, paid or pending is waiting, the rest did not go through", () => {
  assert.equal(billingApi.localOrderOutcome({ status: "paid", fulfilled: true }), "success");
  assert.equal(billingApi.localOrderOutcome({ status: "paid", fulfilled: false }), "processing");
  assert.equal(billingApi.localOrderOutcome({ status: "pending", fulfilled: false }), "processing");
  assert.equal(billingApi.localOrderOutcome({ status: "cancelled", fulfilled: false }), "failed");
  assert.equal(billingApi.localOrderOutcome({ status: "expired", fulfilled: false }), "failed");
  assert.equal(billingApi.localOrderOutcome(null), "processing");
});

test("plans and packs offer Payme and Click only where the server takes them", async () => {
  const plans = await readFile(new URL("../app/settings/plans/page.tsx", import.meta.url), "utf8");
  assert.match(plans, /localPaymentsOf\(summary\)/);
  assert.match(plans, /item=\{\{ kind: "plan", planKey: plan\.key \}\}/);
  assert.match(plans, /listPrice\.currency === "UZS"/, "only plans priced in som");
  const packs = await readFile(new URL("../components/console/TopUpPacksPanel.tsx", import.meta.url), "utf8");
  assert.match(packs, /purchaseMode === "checkout"/);
  assert.match(packs, /topups\.howToBuy/, "without a checkout the panel still says how to buy");
  const provider = await readFile(new URL("../src/providers/billing-provider.tsx", import.meta.url), "utf8");
  assert.match(provider, /returnPath: "\/settings\/billing\/payment"/);
  assert.match(provider, /validateBillingRedirectUrl\(response\.redirectUrl\)/, "the provider's link is checked before leaving");
});
