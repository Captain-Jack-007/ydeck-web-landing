import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChecklistInput } from "@/src/lib/home-model";
import {
  formatPlanDate,
  resolveAutoReplies,
  resolveChecklist,
  resolveHomeMeters,
  resolveHomeSubtitle,
  resolvePlanName,
  resolvePlanRenewal,
} from "@/src/lib/home-model";
import { isChannelConnected, normalizeConnectionStatus } from "@/src/lib/sales-operator-channels";
import { resolveAttentionItems } from "@/src/lib/workspace-attention";
import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { WorkspaceBillingSummary } from "@/src/api/types";

const COMPLETE: ChecklistInput = {
  computerCount: 1,
  emailVerified: true,
  passwordConfigured: true,
  connectedChannelCount: 1,
  memberCount: 2,
};

const step = (id: string, input: ChecklistInput = COMPLETE) => {
  const found = resolveChecklist(input).find((item) => item.id === id);
  assert.ok(found, `no step ${id}`);
  return found;
};

function channel(overrides: Partial<SalesChannelConnection> = {}): SalesChannelConnection {
  return {
    id: "conn_1",
    provider: "instagram",
    status: "connected",
    accountName: "shop",
    inboundIngestionEnabled: true,
    automatedRepliesEnabled: false,
    authorizationExpiresAt: null,
    safeErrorCode: null,
    ...overrides,
  } as SalesChannelConnection;
}

/* --- A1: every checklist step reads the source it claims to ----------------- */

test("the channel step is driven by connected channels, not by channel records", () => {
  // The regression: a workspace with a pending or failed connection row had
  // channels.length > 0, so the step showed done with nothing connected while
  // the Sales Agent card correctly showed zero.
  assert.equal(step("channel", { ...COMPLETE, connectedChannelCount: 0 }).done, false);
  assert.equal(step("channel", { ...COMPLETE, connectedChannelCount: 1 }).done, true);
});

test("the channel step agrees with the Sales Agent card's count", () => {
  const connections = [
    channel({ id: "a", status: "pending" }),
    channel({ id: "b", status: "revoked" }),
  ];
  const cardCount = connections.filter((item) => item.status === "connected").length;
  assert.equal(cardCount, 0);
  assert.equal(step("channel", { ...COMPLETE, connectedChannelCount: cardCount }).done, false);
});

test("the desktop step counts computers, not pairings", () => {
  assert.equal(step("desktop", { ...COMPLETE, computerCount: 0 }).done, false);
  assert.equal(step("desktop", { ...COMPLETE, computerCount: 1 }).text, "1 computer paired");
  assert.equal(step("desktop", { ...COMPLETE, computerCount: 3 }).text, "3 computers paired");
});

test("email and password steps require positive evidence, never unknown", () => {
  for (const id of ["email", "password"] as const) {
    const key = id === "email" ? "emailVerified" : "passwordConfigured";
    assert.equal(step(id, { ...COMPLETE, [key]: null }).done, false, `${id} must stay pending when unknown`);
    assert.equal(step(id, { ...COMPLETE, [key]: false }).done, false);
    assert.equal(step(id, { ...COMPLETE, [key]: true }).done, true);
  }
});

test("the teammate step needs more than one member and links to Members", () => {
  assert.equal(step("members", { ...COMPLETE, memberCount: null }).done, false);
  assert.equal(step("members", { ...COMPLETE, memberCount: 1 }).done, false);
  assert.equal(step("members", { ...COMPLETE, memberCount: 2 }).done, true);
  assert.equal(step("members").href, "/settings/access");
});

test("the checklist has five steps and each pending one links somewhere it can be done", () => {
  const steps = resolveChecklist({
    computerCount: 0, emailVerified: false, passwordConfigured: false,
    connectedChannelCount: 0, memberCount: 1,
  });
  assert.equal(steps.length, 5);
  for (const item of steps) {
    assert.equal(item.done, false);
    assert.match(item.href, /^\/(settings|sales-operator)\//);
    assert.ok(item.action.length > 0);
  }
});

/* --- A2: the subtitle is derived and cannot overclaim ----------------------- */

test("the subtitle names the workspace while setup is incomplete", () => {
  assert.equal(
    resolveHomeSubtitle({ workspaceName: "Acme", setupComplete: false, connectedChannelCount: 0, ready: true, faultCount: 0 }),
    "Finish setting up Acme to put Sales Agent to work.",
  );
});

test("the subtitle claims Sales Agent is working only when a channel is connected", () => {
  assert.equal(
    resolveHomeSubtitle({ workspaceName: "Acme", setupComplete: true, connectedChannelCount: 1, ready: true, faultCount: 0 }),
    "Sales Agent is handling every conversation.",
  );
  // Defensive: setup complete but no channel must never produce the claim.
  assert.doesNotMatch(
    resolveHomeSubtitle({ workspaceName: "Acme", setupComplete: true, connectedChannelCount: 0, ready: true, faultCount: 0 }),
    /handling/,
  );
});

test("the subtitle never claims or denies state before the data loads", () => {
  const subtitle = resolveHomeSubtitle({ workspaceName: "Acme", setupComplete: false, connectedChannelCount: 0, ready: false, faultCount: 0 });
  assert.doesNotMatch(subtitle, /handling|Finish setting up/);
});

test("the subtitle does not claim full coverage while a channel is faulty", () => {
  // A connected channel is not a working one: this sentence sits directly above
  // a "Not receiving messages" pill, and must not contradict it.
  assert.equal(
    resolveHomeSubtitle({ workspaceName: "Acme", setupComplete: true, connectedChannelCount: 1, ready: true, faultCount: 1 }),
    "One thing needs your attention before Sales Agent is fully covered.",
  );
  assert.equal(
    resolveHomeSubtitle({ workspaceName: "Acme", setupComplete: true, connectedChannelCount: 1, ready: true, faultCount: 3 }),
    "3 things need your attention before Sales Agent is fully covered.",
  );
});

test("the subtitle falls back to a generic noun when the workspace name is unknown", () => {
  assert.equal(
    resolveHomeSubtitle({ workspaceName: null, setupComplete: false, connectedChannelCount: 0, ready: true, faultCount: 0 }),
    "Finish setting up your workspace to put Sales Agent to work.",
  );
  assert.match(
    resolveHomeSubtitle({ workspaceName: "   ", setupComplete: false, connectedChannelCount: 0, ready: true, faultCount: 0 }),
    /your workspace/,
  );
});

/* --- A3: automated replies ------------------------------------------------- */

test("automated replies show an em dash when nothing is connected", () => {
  assert.equal(resolveAutoReplies([]), "—");
  assert.equal(resolveAutoReplies([channel({ status: "pending", automatedRepliesEnabled: true })]), "—");
});

test("automated replies read only connected channels", () => {
  assert.equal(resolveAutoReplies([channel({ automatedRepliesEnabled: false })]), "Off");
  assert.equal(resolveAutoReplies([channel({ automatedRepliesEnabled: true })]), "On");
  assert.equal(
    resolveAutoReplies([channel({ automatedRepliesEnabled: false }), channel({ id: "c2", automatedRepliesEnabled: true })]),
    "On",
  );
});

/* --- B9: setup work does not appear as a fault ------------------------------ */

const attentionInput = {
  channelsStatus: "ready",
  channelsError: null,
  desktop: { state: "none", detail: "" } as never,
  instagramEnabled: true,
  now: Date.parse("2026-10-02T00:00:00Z"),
};

test("an empty workspace reports no faults, only setup work", () => {
  const items = resolveAttentionItems({ ...attentionInput, channels: [] });
  assert.equal(items.filter((item) => item.kind === "fault").length, 0);
  assert.ok(items.some((item) => item.kind === "setup"));
});

test("channel errors, expiry and pausing are faults", () => {
  const error = resolveAttentionItems({ ...attentionInput, channels: [channel({ safeErrorCode: "DELIVERY_FAILED" })] });
  assert.equal(error.filter((item) => item.kind === "fault").length, 1);

  const expiring = resolveAttentionItems({
    ...attentionInput,
    channels: [channel({ authorizationExpiresAt: "2026-10-04T00:00:00Z" })],
  });
  assert.ok(expiring.some((item) => item.kind === "fault" && /expires soon/.test(item.title)));

  const paused = resolveAttentionItems({ ...attentionInput, channels: [channel({ inboundIngestionEnabled: false })] });
  assert.ok(paused.some((item) => item.kind === "fault" && /paused/.test(item.title)));
});

test("plan gating is setup, not a fault", () => {
  const items = resolveAttentionItems({ ...attentionInput, channels: [], instagramEnabled: false });
  const gated = items.find((item) => item.id === "instagram-not-entitled");
  assert.equal(gated?.kind, "setup");
});

/* --- B11: plan and usage --------------------------------------------------- */

test("meters are read from billing usage", () => {
  const meters = resolveHomeMeters({
    usage: [
      { metric: "slides_per_month", used: 120, limit: 500, remaining: 380 },
      { metric: "team_members", used: 3, limit: 5, remaining: 2 },
      { metric: "sales_channels", used: 1, limit: 2, remaining: 1 },
    ],
    memberCount: 3,
    connectedChannelCount: 1,
  });
  assert.deepEqual(
    meters.map((meter) => [meter.id, meter.used, meter.limit]),
    [["slides", 120, 500], ["members", 3, 5], ["channels", 1, 2]],
  );
});

test("meters fall back to locally known counts with no invented limit", () => {
  const meters = resolveHomeMeters({ usage: [], memberCount: 2, connectedChannelCount: 1 });
  const byId = Object.fromEntries(meters.map((meter) => [meter.id, meter]));
  assert.equal(byId.members.used, 2);
  assert.equal(byId.members.limit, null);
  assert.equal(byId.channels.used, 1);
  assert.equal(byId.slides.used, 0);
  assert.equal(byId.channels.zeroLabel, "Not in plan");
});

test("plan dates render identically regardless of host timezone", () => {
  assert.equal(formatPlanDate("2026-11-01T00:00:00Z"), "1 Nov 2026");
  assert.equal(formatPlanDate("not a date"), null);
});

const billing = (overrides: Partial<WorkspaceBillingSummary> = {}): WorkspaceBillingSummary => ({
  availableActions: {},
  subscription: { planKey: "free", planName: "Free", status: "active" },
  ...overrides,
});

test("the plan line states renewal, cancellation or a missing payment method", () => {
  assert.equal(resolvePlanRenewal(null), "No payment method");
  assert.equal(resolvePlanRenewal(billing()), "No payment method");
  assert.equal(
    resolvePlanRenewal(billing({ payment: { nextPaymentAt: "2026-11-01T00:00:00Z" } })),
    "Renews 1 Nov 2026",
  );
  assert.equal(
    resolvePlanRenewal(billing({
      subscription: { planKey: "pro", status: "active", currentPeriodEnd: "2026-11-01T00:00:00Z", cancelAtPeriodEnd: true },
    })),
    "Ends 1 Nov 2026",
  );
});

test("the plan name distinguishes loading from unavailable", () => {
  assert.equal(resolvePlanName(billing(), "ready"), "Free");
  assert.equal(resolvePlanName(null, "loading"), "Loading");
  assert.equal(resolvePlanName(null, "error"), "Unavailable");
});

/* --- One definition of "connected" ----------------------------------------- */

test("both status spellings the API uses count as connected", () => {
  // The console had split over this: the channel card matched only "active" and
  // rendered a healthy channel as "Needs attention" in red, while the sidebar,
  // derived separately, said "On shift" about the same channel.
  for (const status of ["active", "connected"]) {
    assert.equal(isChannelConnected(status), true, `${status} should count as connected`);
    assert.equal(resolveAutoReplies([channel({ status, automatedRepliesEnabled: true })]), "On");
    assert.equal(step("channel", { ...COMPLETE, connectedChannelCount: 1 }).done, true);
  }
});

test("statuses that are not working do not count as connected", () => {
  for (const status of ["pending", "connecting", "paused", "disconnected", "revoked", "authorization_expired", ""]) {
    assert.equal(isChannelConnected(status), false, `${status} must not count as connected`);
  }
  assert.equal(isChannelConnected(null), false);
  assert.equal(isChannelConnected(undefined), false);
});

test("a healthy channel is never reported as needing attention", () => {
  for (const status of ["active", "connected"]) {
    assert.equal(normalizeConnectionStatus(status).label, "Connected");
    assert.equal(normalizeConnectionStatus(status).tone, "success");
  }
});

/* --- Stale computers -------------------------------------------------------- */

const device = (lastSeenAt: string | null, name = "MacBook-Air.local") => ({
  id: name, name, status: "active", lastSeenAt,
});

test("a computer unused for three weeks is surfaced, with its name", () => {
  const now = Date.parse("2026-10-01T00:00:00Z");
  const items = resolveAttentionItems({
    ...attentionInput,
    now,
    channels: [channel()],
    devices: [device("2026-09-07T00:00:00Z")] as never,
  });
  const stale = items.find((item) => item.id.startsWith("device-stale"));
  assert.ok(stale, "a 24-day-old computer should be surfaced");
  assert.match(stale.title, /hasn't been used in 3 weeks/);
  assert.match(stale.description, /MacBook-Air\.local/);
  // Revoking it is routine, so this is information rather than an alarm.
  assert.equal(stale.tone, "info");
});

test("a computer in regular use is not surfaced", () => {
  const now = Date.parse("2026-10-01T00:00:00Z");
  for (const lastSeen of ["2026-09-29T00:00:00Z", "2026-09-15T00:00:00Z"]) {
    const items = resolveAttentionItems({
      ...attentionInput, now, channels: [channel()], devices: [device(lastSeen)] as never,
    });
    assert.equal(items.some((item) => item.id.startsWith("device-stale")), false, `${lastSeen} is recent`);
  }
});

test("a computer with no last-seen time is not guessed about", () => {
  const items = resolveAttentionItems({
    ...attentionInput,
    now: Date.parse("2026-10-01T00:00:00Z"),
    channels: [channel()],
    devices: [device(null)] as never,
  });
  assert.equal(items.some((item) => item.id.startsWith("device-stale")), false);
});

test("repeat pairings of one computer raise one item, not one per pairing", () => {
  const now = Date.parse("2026-10-01T00:00:00Z");
  const items = resolveAttentionItems({
    ...attentionInput,
    now,
    channels: [channel()],
    devices: [
      device("2026-09-01T00:00:00Z"),
      device("2026-08-01T00:00:00Z"),
      device("2026-07-01T00:00:00Z"),
    ] as never,
  });
  assert.equal(items.filter((item) => item.id.startsWith("device-stale")).length, 1);
});

test("the password step says how you signed in only when it can tell", () => {
  const google = resolveChecklist({ ...COMPLETE, passwordConfigured: false, authenticationMethods: ["google"] })
    .find((item) => item.id === "password");
  assert.match(google!.text, /You signed up with Google/);

  // No evidence either way: no claim about how they signed up.
  const unknown = resolveChecklist({ ...COMPLETE, passwordConfigured: false, authenticationMethods: null })
    .find((item) => item.id === "password");
  assert.doesNotMatch(unknown!.text, /Google/);
});
