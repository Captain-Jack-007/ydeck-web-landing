import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getGrowthSummary, listAdminUsers, setAdminUserStatus, type GrowthSummary } from "@/src/api/admin";
import { bucketLabel, FUNNEL, seriesMax, stepRate } from "@/src/lib/admin-growth";
import { shouldCountVisit } from "@/src/lib/visit-beacon";
import { groupFor, titleFor } from "@/components/console/nav";

const totals = { visits: 200, signups: 20, verified: 15, salesAgentAdded: 10, firstChannel: 0, firstReply: 0 };

test("the funnel runs from a visit to the first reply, in order", () => {
  assert.deepEqual(FUNNEL.map((step) => step.metric), ["visits", "signups", "verified", "salesAgentAdded", "firstChannel", "firstReply"]);
});

test("each step is a share of the step before, and blank when that step is zero", () => {
  assert.equal(stepRate(totals, 0), null);
  assert.equal(stepRate(totals, 1), 10);
  assert.equal(stepRate(totals, 2), 75);
  assert.equal(stepRate(totals, 4), 0);
  assert.equal(stepRate(totals, 5), null, "no share of a zero");
});

test("buckets read as a day or a week", () => {
  assert.equal(bucketLabel("2026-12-08", "day"), "Dec 8");
  assert.equal(bucketLabel("2026-12-07", "week"), "Week of Dec 7");
});

test("bars are drawn against at least one, so an empty period draws nothing", () => {
  const summary = { series: [{ bucket: "2026-12-08", ...totals, signups: 0 }] } as GrowthSummary;
  assert.equal(seriesMax(summary, "signups"), 1);
});

test("the admin pages call the cloud admin API, and a status change carries its reason", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify({ items: [], page: 1, limit: 25, total: 0, totalPages: 0, user: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    await getGrowthSummary(90);
    await listAdminUsers({ page: 2, search: " ana ", status: "suspended" });
    await setAdminUserStatus("u1", "suspended", "spam sign-ups");
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.match(calls[0].url, /\/api\/v1\/admin\/growth\?days=90$/);
  assert.match(calls[1].url, /\/api\/v1\/admin\/users\?page=2&limit=25&search=ana&status=suspended$/);
  assert.match(calls[2].url, /\/api\/v1\/admin\/users\/u1$/);
  assert.equal(calls[2].init?.method, "PATCH");
  assert.deepEqual(JSON.parse(String(calls[2].init?.body)), { status: "suspended", reason: "spam sign-ups" });
});

test("only public pages count as visits, and never when the browser asks not to be tracked", () => {
  const open = { doNotTrack: null, globalPrivacyControl: false };
  assert.equal(shouldCountVisit("/", open), true);
  assert.equal(shouldCountVisit("/auth/sign-up/", open), true);
  assert.equal(shouldCountVisit("/workspace", open), false, "the signed-in app is use, not a visit");
  assert.equal(shouldCountVisit("/admin", open), false);
  assert.equal(shouldCountVisit("/", { doNotTrack: "1" }), false);
  assert.equal(shouldCountVisit("/", { globalPrivacyControl: true }), false);
});

test("the visit beacon sends no cookie and nothing but the path and the referrer", async () => {
  const source = await readFile("components/VisitBeacon.tsx", "utf8");
  assert.match(source, /credentials: "omit"/);
  assert.match(source, /JSON\.stringify\(\{ path: pathname, referrer \}\)/);
  const layout = await readFile("app/layout.tsx", "utf8");
  assert.match(layout, /<VisitBeacon \/>/);
});

test("the admin pages have titles and stay out of search engines", async () => {
  assert.equal(titleFor("/admin"), "Growth");
  assert.equal(titleFor("/admin/users"), "Users");
  assert.equal(groupFor("/admin"), "Admin");
  const layout = await readFile("app/admin/layout.tsx", "utf8");
  assert.match(layout, /robots: \{ index: false, follow: false \}/);
  assert.match(layout, /<RequireAuth>/);
});
