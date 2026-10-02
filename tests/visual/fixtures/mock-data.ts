/**
 * The mock's own data, in the API's shapes.
 *
 * TEST-ONLY. Nothing in app/, components/ or src/ may import this file.
 *
 * These reproduce DATA.sample and DATA.new from
 * docs/redesign/ydeck-console.html exactly — same workspace, channels,
 * computers, members, plan and usage — so the visual diff compares layout
 * rather than content. If a number here stops matching the mock, the diff will
 * report a difference that is not a difference, so change the mock first and
 * mirror it here.
 *
 * The mock uses display strings ("Today, 14:02"); the API uses ISO timestamps,
 * so those are converted against the mock's own "today", 1 October 2026.
 */

const TODAY = Date.parse("2026-10-01T14:30:00.000Z");
const DAY = 86_400_000;
const at = (offsetMs: number) => new Date(TODAY + offsetMs).toISOString();

/* --- Shared ---------------------------------------------------------------- */

const PLANS = {
  free: { key: "free", name: "Free", slides: 50, members: 1, channels: 1 },
  business: { key: "business", name: "Business", slides: 2000, members: 10, channels: 3 },
};

/* --- DATA.sample: "Oslo Furniture" ----------------------------------------- */

export const sample = {
  user: {
    id: "usr_sample",
    displayName: "Sardorbek S.",
    primaryEmail: "serdarbusinessinvestors@gmail.com",
    avatarUrl: null,
    emailVerified: true,
    authenticationMethods: ["email_password"],
    createdAt: at(-300 * DAY),
  },

  workspace: {
    id: "wsp_sample",
    name: "Oslo Furniture",
    type: "organization",
    status: "active",
    role: "owner",
    isCurrent: true,
  },

  security: {
    emailVerified: true,
    passwordConfigured: true,
    authenticationMethods: ["email_password"],
    passwordChangedAt: at(-50 * DAY),
    activeSessionCount: 3,
  },

  channels: [{
    id: "ig1",
    provider: "instagram",
    status: "connected",
    externalAccountId: "ig_oslo",
    accountName: "Oslo Furniture",
    username: "oslo.furniture.uz",
    imageUrl: null,
    linkedBusinessName: "Oslo Furniture",
    capabilities: ["receive_messages", "send_text"],
    inboundIngestionEnabled: true,
    automatedRepliesEnabled: true,
    connectedAt: at(-4 * DAY),
    disconnectedAt: null,
    authorizationExpiresAt: at(52 * DAY),
    lastInboundEventAt: at(-2 * 60 * 1000),
    lastOutboundDeliveryAt: at(-60 * 1000),
    lastHealthCheckAt: at(-5 * 60 * 1000),
    lastHealthyAt: at(-5 * 60 * 1000),
    lastErrorAt: null as string | null,
    safeErrorCode: null as string | null,
    safeErrorMessage: null as string | null,
    revision: 3,
  }],

  // Three computers, one pairing each.
  devices: [
    { id: "p1", name: "Azizas-MacBook-Pro.local", platform: "macOS", architecture: "Apple silicon", appVersion: "0.11.1", status: "active", trustLevel: "standard", approvedAt: at(-44 * DAY), firstSeenAt: at(-44 * DAY), lastSeenAt: at(-28 * 60 * 1000) },
    { id: "p2", name: "BEKZOD-PC", platform: "Windows", architecture: "x64", appVersion: "0.11.0", status: "active", trustLevel: "standard", approvedAt: at(-29 * DAY), firstSeenAt: at(-29 * DAY), lastSeenAt: at(-1 * DAY) },
    { id: "p3", name: "MacBook-Air.local", platform: "macOS", architecture: "Apple silicon", appVersion: "0.10.4", status: "active", trustLevel: "standard", approvedAt: at(-84 * DAY), firstSeenAt: at(-84 * DAY), lastSeenAt: at(-21 * DAY) },
  ],

  members: [
    { id: "m1", displayName: "Sardorbek S.", email: "serdarbusinessinvestors@gmail.com", role: "owner", status: "active", lastSeenAt: at(-60 * 1000) },
    { id: "m2", displayName: "Aziza R.", email: "aziza@oslofurniture.uz", role: "admin", status: "active", lastSeenAt: at(-2 * 60 * 60 * 1000) },
    { id: "m3", displayName: "Bekzod T.", email: "bekzod@oslofurniture.uz", role: "member", status: "active", lastSeenAt: at(-1 * DAY) },
    { id: "m4", displayName: "Dilnoza K.", email: "dilnoza@oslofurniture.uz", role: "member", status: "invited", lastSeenAt: null },
  ],

  sessions: [
    { id: "s1", current: true, clientType: "web", browser: "Chrome", platform: "macOS", location: "Tashkent", createdAt: at(-10 * DAY), lastUsedAt: at(0) },
    { id: "s2", current: false, clientType: "mobile", browser: "Safari", platform: "iPhone", location: "Tashkent", createdAt: at(-20 * DAY), lastUsedAt: at(-5 * 60 * 60 * 1000) },
    { id: "s3", current: false, clientType: "web", browser: "Chrome", platform: "Windows", location: "Samarkand", createdAt: at(-40 * DAY), lastUsedAt: at(-3 * DAY) },
  ],

  billing: {
    workspaceId: "wsp_sample",
    canManageBilling: true,
    availableActions: { canUpgrade: true, canDowngrade: true, canCancel: true, canOpenPortal: true },
    subscription: {
      planKey: PLANS.business.key,
      planName: PLANS.business.name,
      status: "active",
      currentPeriodEnd: "2026-11-01T00:00:00.000Z",
    },
    payment: { status: "ok", nextPaymentAt: "2026-11-01T00:00:00.000Z" },
    entitlements: { booleans: { "agents.sales_operator.instagram_enabled": true } },
    usage: [
      { metric: "monthly_slides", used: 412, limit: PLANS.business.slides, remaining: PLANS.business.slides - 412, periodEnd: "2026-11-01T00:00:00.000Z" },
      { metric: "team_members", used: 4, limit: PLANS.business.members, remaining: 6 },
      { metric: "sales_agent_channels", used: 1, limit: PLANS.business.channels, remaining: 2 },
    ],
  },

  invoices: {
    items: [
      { id: "INV-0012", number: "INV-0012", status: "paid", amountPaidMinor: 14900, currency: "usd", createdAt: "2026-10-01T00:00:00.000Z" },
      { id: "INV-0011", number: "INV-0011", status: "paid", amountPaidMinor: 14900, currency: "usd", createdAt: "2026-09-01T00:00:00.000Z" },
      { id: "INV-0010", number: "INV-0010", status: "paid", amountPaidMinor: 2900, currency: "usd", createdAt: "2026-08-01T00:00:00.000Z" },
    ],
    page: 1, limit: 10, total: 3, hasNextPage: false,
  },

  /** GET .../sales-operator/overview, in the server's documented shape. */
  overview: {
    operational: {
      conversations: { total: 12, active: 9, waitingForManager: 3 },
      attention: {
        total: 3,
        items: [
          { type: "HANDOFF_REQUESTED", severity: "critical", entityType: "conversation", entityId: "c01", createdAt: at(-20 * 60 * 1000), explanation: "Timur M. asks for a 15% discount, above policy.", recommendedAction: "Take over the conversation." },
          { type: "HANDOFF_REQUESTED", severity: "critical", entityType: "conversation", entityId: "c02", createdAt: at(-35 * 60 * 1000), explanation: "Sevara A. reports delivery is 3 days late.", recommendedAction: "Take over the conversation." },
          { type: "HANDOFF_REQUESTED", severity: "critical", entityType: "conversation", entityId: "c03", createdAt: at(-50 * 60 * 1000), explanation: "Jasur B. asked to talk to a person.", recommendedAction: "Take over the conversation." },
        ],
      },
    },
  },

  permissions: ["sales_operator.channel.manage", "sales_operator.install", "sales_operator.manage", "workspace.members.read"],
};

/* --- DATA.new: "Sardorbek's workspace" ------------------------------------- */

export const fresh = {
  user: {
    id: "usr_new",
    displayName: "Sardorbek",
    // A personal workspace is created with this as its name; the console shows
    // "Sardorbek's workspace" rather than printing the address.
    primaryEmail: "serdarbusinessinvestors@gmail.com",
    avatarUrl: null,
    emailVerified: false,
    authenticationMethods: ["google"],
    createdAt: at(-60 * DAY),
  },

  workspace: {
    id: "wsp_new",
    name: "serdarbusinessinvestors@gmail.com",
    type: "personal",
    status: "active",
    role: "owner",
    isCurrent: true,
  },

  security: {
    emailVerified: false,
    passwordConfigured: false,
    authenticationMethods: ["google"],
    passwordChangedAt: null,
    activeSessionCount: 1,
  },

  channels: [] as typeof sample.channels,

  // One computer, paired seven times — the mock's DATA.new case.
  devices: Array.from({ length: 7 }, (_, index) => ({
    id: `n${index + 1}`,
    name: "MacBook-Pro-2.local",
    platform: "macOS",
    architecture: "arm64",
    appVersion: "0.11.1",
    status: "active",
    trustLevel: "standard",
    approvedAt: at(-(44 + index * 7) * DAY),
    firstSeenAt: at(-(44 + index * 7) * DAY),
    lastSeenAt: at(-(9 + index * 9) * DAY),
  })),

  members: [
    { id: "m1", displayName: "Sardorbek", email: "serdarbusinessinvestors@gmail.com", role: "owner", status: "active", lastSeenAt: at(-60 * 1000) },
  ],

  sessions: [
    { id: "s1", current: true, clientType: "web", browser: "Chrome", platform: "macOS", location: "Tashkent", createdAt: at(-10 * DAY), lastUsedAt: at(0) },
  ],

  billing: {
    workspaceId: "wsp_new",
    canManageBilling: true,
    availableActions: { canCheckout: true, canUpgrade: true, canOpenPortal: false },
    subscription: { planKey: PLANS.free.key, planName: PLANS.free.name, status: "active" },
    payment: null,
    entitlements: { booleans: { "agents.sales_operator.instagram_enabled": true } },
    usage: [
      { metric: "monthly_slides", used: 0, limit: PLANS.free.slides, remaining: PLANS.free.slides, periodEnd: "2026-11-01T00:00:00.000Z" },
      { metric: "team_members", used: 1, limit: PLANS.free.members, remaining: 0 },
      { metric: "sales_agent_channels", used: 0, limit: PLANS.free.channels, remaining: 1 },
    ],
  },

  invoices: { items: [], page: 1, limit: 10, total: 0, hasNextPage: false },

  // No installation yet, which is what the server returns for a fresh workspace.
  overview: null,

  permissions: ["sales_operator.channel.manage", "sales_operator.install", "sales_operator.manage", "workspace.members.read"],
};

export type MockState = typeof sample;

/** Keyed by the mock's own "Workspace data" toggle values. */
export const STATES: Record<string, MockState> = {
  sample: sample as MockState,
  new: fresh as unknown as MockState,
};


/* --- Channel and role variants, matching the mock's own toggles ------------- */

/**
 * The mock's "Instagram" and "Your role" toggles, applied to a state.
 *
 * The mock changes one in-memory flag; the API has no such flag, so each case
 * is expressed as the channel record or permission set that would actually
 * produce it.
 */
export type ChannelCase = "healthy" | "expiring" | "error" | "gated" | "unreachable";
export type RoleCase = "owner" | "member";

export function withChannelCase(state: MockState, which: ChannelCase): MockState {
  const [channel] = state.channels;
  if (!channel) return state;

  if (which === "gated") {
    return {
      ...state,
      // The entitlement is off, which is how the server reports "not enabled".
      billing: {
        ...state.billing,
        entitlements: { booleans: { "agents.sales_operator.instagram_enabled": false } },
      },
    };
  }

  if (which === "unreachable") {
    // Signalled by the harness, which fails the channels request itself.
    return { ...state, channels: [] as typeof state.channels };
  }

  const variants: Record<"healthy" | "expiring" | "error", Partial<typeof channel>> = {
    healthy: {},
    expiring: { authorizationExpiresAt: new Date(Date.parse("2026-10-04T00:00:00.000Z")).toISOString() },
    error: {
      safeErrorCode: "channel_authorization_invalid",
      safeErrorMessage: "Messages stopped arriving at 13:40",
      lastErrorAt: new Date(Date.parse("2026-10-01T13:40:00.000Z")).toISOString(),
    },
  };

  return { ...state, channels: [{ ...channel, ...variants[which] }] };
}

export function withRole(state: MockState, role: RoleCase): MockState {
  if (role === "owner") return state;
  return {
    ...state,
    workspace: { ...state.workspace, role: "member" },
    // A member keeps workspace.read and loses channel management.
    permissions: ["workspace.members.read"],
  };
}
