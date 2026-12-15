import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChecklistInput } from "@/src/lib/home-model";
import {
  formatPlanDate,
  isSetupComplete,
  resolveAutoReplies,
  resolveChecklist as checklistKeys,
  resolveHomeMeters,
  resolveHomeSubtitle as subtitleMessage,
  resolvePlanName as planNameMessage,
  resolvePlanRenewal as planRenewalMessage,
  setupProgress,
} from "@/src/lib/home-model";
import { resolveAddSalesAgentRefusal } from "@/src/lib/agent-status";
import { translator } from "@/src/i18n/translate";
import { isChannelConnected, normalizeConnectionStatus } from "@/src/lib/sales-operator-channels";
import { parseSalesOperatorOverview, overviewAttentionItems } from "@/src/lib/sales-operator-overview";
import { resolveAttentionItems as attentionMessages } from "@/src/lib/workspace-attention";
import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { WorkspaceBillingSummary } from "@/src/api/types";

// The helpers return dictionary keys. These tests are about what a person reads,
// so each one is said in English before it is checked.
const { t, tm } = translator("en");
const resolveChecklist = (input: ChecklistInput) =>
  checklistKeys(input).map((item) => ({ ...item, title: t(item.title), text: tm(item.text), action: t(item.action) }));
const resolveHomeSubtitle = (input: Parameters<typeof subtitleMessage>[0]) => tm(subtitleMessage(input));
const resolvePlanRenewal = (summary: WorkspaceBillingSummary | null) => tm(planRenewalMessage(summary));
const resolvePlanName = (summary: WorkspaceBillingSummary | null, status: string) => tm(planNameMessage(summary, status));
const resolveAttentionItems = (input: Parameters<typeof attentionMessages>[0]) =>
  attentionMessages(input).map((item) => ({ ...item, title: tm(item.title), description: tm(item.description), actionLabel: t(item.actionLabel) }));

const COMPLETE: ChecklistInput = {
  emailVerified: true,
  passwordConfigured: true,
  connectedChannelCount: 1,
  automatedReplies: "on",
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

test("the replies step is done only when a connected channel answers on its own", () => {
  assert.equal(step("replies", { ...COMPLETE, automatedReplies: null }).done, false);
  assert.equal(step("replies", { ...COMPLETE, automatedReplies: "off" }).done, false);
  assert.equal(step("replies", { ...COMPLETE, automatedReplies: "on" }).done, true);
  assert.equal(step("replies").href, "/sales-operator/channels");
});

test("setup holds no step a web user cannot finish here", () => {
  // Desktop pairing needs downloads that are not published, and invites have
  // no API yet. Either one kept setup open for good.
  const ids = resolveChecklist(COMPLETE).map((item) => item.id);
  assert.deepEqual(ids, ["email", "channel", "replies", "password"]);
});

test("the optional password step never holds setup open", () => {
  const steps = checklistKeys({ ...COMPLETE, passwordConfigured: false });
  assert.equal(isSetupComplete(steps), true);
  assert.deepEqual(setupProgress(steps), { done: 3, total: 3 });
  const unfinished = checklistKeys({ ...COMPLETE, automatedReplies: "off", passwordConfigured: false });
  assert.equal(isSetupComplete(unfinished), false);
  assert.deepEqual(setupProgress(unfinished), { done: 2, total: 3 });
});

test("email and password steps require positive evidence, never unknown", () => {
  for (const id of ["email", "password"] as const) {
    const key = id === "email" ? "emailVerified" : "passwordConfigured";
    assert.equal(step(id, { ...COMPLETE, [key]: null }).done, false, `${id} must stay pending when unknown`);
    assert.equal(step(id, { ...COMPLETE, [key]: false }).done, false);
    assert.equal(step(id, { ...COMPLETE, [key]: true }).done, true);
  }
});

test("each pending step links somewhere it can be done", () => {
  const steps = resolveChecklist({
    emailVerified: false, passwordConfigured: false,
    connectedChannelCount: 0, automatedReplies: null,
  });
  assert.equal(steps.length, 4);
  for (const item of steps) {
    assert.equal(item.done, false);
    assert.match(item.href, /^\/(settings|sales-operator)\//);
    assert.ok(item.action.length > 0);
  }
});

test("a refused Add Sales Agent says why and offers the next step", () => {
  assert.deepEqual(resolveAddSalesAgentRefusal("SALES_OPERATOR_ENTITLEMENT_REQUIRED", 403), { message: "addAgent.error.generic", next: "retry" }, "every plan includes Sales Agent, so it never sends people to plans or to ask for access");
  assert.deepEqual(resolveAddSalesAgentRefusal("SALES_OPERATOR_FEATURE_DISABLED", 403), { message: "addAgent.error.generic", next: "retry" });
  assert.deepEqual(resolveAddSalesAgentRefusal("SALES_OPERATOR_RELEASE_UNAVAILABLE", 409), { message: "addAgent.error.generic", next: "retry" });
  assert.deepEqual(resolveAddSalesAgentRefusal("WORKSPACE_PERMISSION_REQUIRED", 403), { message: "addAgent.error.owner", next: "owner" });
  assert.deepEqual(resolveAddSalesAgentRefusal("NETWORK_ERROR", undefined), { message: "addAgent.error.generic", next: "retry" });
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
  assert.equal(resolveAutoReplies([]), null);
  assert.equal(resolveAutoReplies([channel({ status: "pending", automatedRepliesEnabled: true })]), null);
});

test("automated replies read only connected channels", () => {
  assert.equal(resolveAutoReplies([channel({ automatedRepliesEnabled: false })]), "off");
  assert.equal(resolveAutoReplies([channel({ automatedRepliesEnabled: true })]), "on");
  assert.equal(
    resolveAutoReplies([channel({ automatedRepliesEnabled: false }), channel({ id: "c2", automatedRepliesEnabled: true })]),
    "on",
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

test("an Instagram channel that is not open yet is setup, not a fault, and never sends people to plans", () => {
  const items = resolveAttentionItems({ ...attentionInput, channels: [], instagramEnabled: false });
  const gated = items.find((item) => item.id === "instagram-not-open");
  assert.equal(gated?.kind, "setup");
  assert.notEqual(gated?.href, "/settings/plans");
});

/* --- B11: plan and usage --------------------------------------------------- */

test("meters are read from billing usage, with credits first and no slides", () => {
  const meters = resolveHomeMeters({
    usage: [
      { metric: "slides_per_month", used: 120, limit: 500, remaining: 380 },
      { metric: "team_members", used: 3, limit: 5, remaining: 2 },
      { metric: "sales_channels", used: 1, limit: 2, remaining: 1 },
    ],
    memberCount: 3,
    connectedChannelCount: 1,
    credits: { used: 1200, limit: 3000 },
  });
  assert.deepEqual(
    meters.map((meter) => [meter.id, meter.used, meter.limit]),
    [["credits", 1200, 3000], ["members", 3, 5], ["channels", 1, 2]],
  );
});

test("meters fall back to locally known counts with no invented limit, and no credits meter without real credits", () => {
  const meters = resolveHomeMeters({ usage: [], memberCount: 2, connectedChannelCount: 1 });
  const byId = Object.fromEntries(meters.map((meter) => [meter.id, meter]));
  assert.equal(byId.members.used, 2);
  assert.equal(byId.members.limit, null);
  assert.equal(byId.channels.used, 1);
  assert.equal(byId.credits, undefined);
  assert.equal(byId.slides, undefined);
  assert.equal(t(byId.channels.zeroLabel!), "Not in plan");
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
    resolvePlanRenewal(billing({ payment: { nextBillingAt: "2026-11-01T00:00:00Z" } })),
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
    assert.equal(resolveAutoReplies([channel({ status, automatedRepliesEnabled: true })]), "on");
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

/* --- The overview the console was discarding -------------------------------- */

test("the waiting count and attention items are read from the overview", () => {
  const overview = parseSalesOperatorOverview({
    operational: {
      conversations: { total: 12, active: 9, waitingForManager: 3 },
      attention: {
        total: 2,
        items: [
          { type: "FAILED_REPLY", severity: "critical", entityId: "c1", explanation: "A reply failed.", recommendedAction: "Retry." },
          { type: "PENDING_APPROVAL", severity: "warning", entityId: "c2", explanation: "A reply needs approval.", recommendedAction: "Review." },
        ],
      },
    },
  });
  assert.equal(overview?.waitingForManager, 3);
  assert.equal(overview?.attention.items.length, 2);
});

test("a workspace with no Sales Operator installation is not an error", () => {
  // The server returns SALES_OPERATOR_NOT_INSTALLED, and the client turns that
  // into null. Home must read it as "nothing to show", not as a failure.
  assert.equal(parseSalesOperatorOverview(null), null);
  assert.equal(parseSalesOperatorOverview({ code: "SALES_OPERATOR_NOT_INSTALLED" })?.waitingForManager, 0);
});

test("malformed overview entries are dropped rather than rendered", () => {
  const overview = parseSalesOperatorOverview({
    operational: {
      conversations: { waitingForManager: -4 },
      attention: { items: [{ type: "NOT_A_TYPE", explanation: "x" }, { type: "FAILED_REPLY" }, null, "nope"] },
    },
  });
  assert.equal(overview?.waitingForManager, 0, "a negative count is not a count");
  assert.deepEqual(overview?.attention.items, []);
});

test("a failed reply points at Channels; a handoff waits for Conversations", () => {
  const overview = parseSalesOperatorOverview({
    operational: { attention: { items: [
      { type: "FAILED_REPLY", severity: "critical", entityId: "c1", explanation: "A reply failed.", recommendedAction: "Retry." },
      { type: "HANDOFF_REQUESTED", severity: "critical", entityId: "c2", explanation: "Customer waiting.", recommendedAction: "Take over." },
    ] } },
  });

  const built = overviewAttentionItems(overview, { conversationsAvailable: false });
  assert.equal(built[0].href, "/sales-operator/channels", "a channel problem has a screen today");
  // No Conversations screen yet, so the item is shown without a button rather
  // than linking somewhere that 404s.
  assert.equal(built[1].href, null);

  const withScreen = overviewAttentionItems(overview, { conversationsAvailable: true });
  assert.equal(withScreen[1].href, "/sales-operator/conversations");
});

test("severity maps to the three attention tones, not two", () => {
  const overview = parseSalesOperatorOverview({
    operational: { attention: { items: [
      { type: "FAILED_REPLY", severity: "critical", entityId: "a", explanation: "x", recommendedAction: "y" },
      { type: "PENDING_APPROVAL", severity: "warning", entityId: "b", explanation: "x", recommendedAction: "y" },
    ] } },
  });
  const built = overviewAttentionItems(overview, { conversationsAvailable: true });
  assert.equal(built[0].tone, "critical");
  assert.equal(built[1].tone, "warning");
});

test("the subtitle reports the waiting count when the server provides one", () => {
  const base = { workspaceName: "Oslo Furniture", setupComplete: true, connectedChannelCount: 1, ready: true, faultCount: 3 };
  assert.equal(
    resolveHomeSubtitle({ ...base, waiting: 3 }),
    "3 customers are waiting for your team. Sales Agent is handling the rest.",
  );
  assert.equal(
    resolveHomeSubtitle({ ...base, waiting: 1 }),
    "1 customer is waiting for your team. Sales Agent is handling the rest.",
  );
  // No waiting conversations: the earlier sentences still apply.
  assert.match(resolveHomeSubtitle({ ...base, waiting: 0 }), /needs? your attention/);
  assert.equal(
    resolveHomeSubtitle({ ...base, faultCount: 0, waiting: 0 }),
    "Sales Agent is handling every conversation.",
  );
});
