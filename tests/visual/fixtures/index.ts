/**
 * Visual-regression fixtures.
 *
 * TEST-ONLY. Nothing in app/, components/ or src/ may import this file — these
 * objects exist purely so the capture script can render states a fresh account
 * cannot reach (a connected channel, an expiring authorization, a device with
 * many pairings, a paid plan with invoices).
 *
 * Shapes mirror src/api/types.ts and src/api/sales-operator exactly. If the API
 * contract changes, these go stale silently, so treat a surprising screenshot
 * as a possible fixture drift before assuming a UI bug.
 *
 * Every name, handle and company here is obviously synthetic.
 */

const NOW = Date.parse("2026-10-01T09:00:00.000Z");
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();
const DAY = 86_400_000;

export const user = {
  id: "usr_fixture",
  displayName: "Sample Operator",
  primaryEmail: "operator@example.invalid",
  avatarUrl: null,
  authenticationMethods: ["email_password"],
  createdAt: iso(-120 * DAY),
};

export const workspace = {
  id: "wsp_fixture",
  name: "Sample Workspace",
  type: "organization",
  status: "active",
  role: "owner",
  isCurrent: true,
};

const baseChannel = {
  provider: "instagram",
  externalAccountId: "ig_fixture",
  accountName: "sample.store",
  username: "sample.store",
  imageUrl: null,
  linkedBusinessName: "Sample Store",
  capabilities: ["receive_messages", "send_text"],
  inboundIngestionEnabled: true,
  automatedRepliesEnabled: true,
  connectedAt: iso(-30 * DAY),
  disconnectedAt: null,
  authorizationExpiresAt: iso(40 * DAY),
  lastInboundEventAt: iso(-2 * 60 * 1000),
  lastOutboundDeliveryAt: iso(-1 * 60 * 1000),
  lastHealthCheckAt: iso(-5 * 60 * 1000),
  lastHealthyAt: iso(-5 * 60 * 1000),
  lastErrorAt: null,
  safeErrorCode: null,
  safeErrorMessage: null,
  revision: 3,
};

export const channels = {
  connected: [{ ...baseChannel, id: "chn_ok", status: "connected" }],

  /** Authorization inside the 7-day warning window. */
  expiring: [{ ...baseChannel, id: "chn_exp", status: "connected", authorizationExpiresAt: iso(4 * DAY) }],

  /** Reported a fault; the card should show the fixing action. */
  errored: [{
    ...baseChannel,
    id: "chn_err",
    status: "connected",
    lastErrorAt: iso(-20 * 60 * 1000),
    safeErrorCode: "channel_authorization_invalid",
    safeErrorMessage: "This channel needs attention.",
  }],

  /** Paused by a person: automation off, inbound off. */
  paused: [{
    ...baseChannel,
    id: "chn_paused",
    status: "paused",
    automatedRepliesEnabled: false,
    inboundIngestionEnabled: false,
  }],

  empty: [] as (typeof baseChannel & { id: string; status: string })[],
};

/** One physical computer paired seven times — the duplicate-row case. */
export const devices = {
  none: [],
  single: [{
    id: "dev_1",
    name: "Sample MacBook Pro",
    platform: "macos",
    architecture: "arm64",
    appVersion: "1.4.2",
    status: "active",
    trustLevel: "standard",
    firstSeenAt: iso(-60 * DAY),
    lastSeenAt: iso(-3 * 60 * 1000),
    approvedAt: iso(-60 * DAY),
  }],
  repeatPairings: Array.from({ length: 7 }, (_, i) => ({
    id: `dev_rep_${i + 1}`,
    name: "Sample MacBook Pro",
    platform: "macos",
    architecture: "arm64",
    appVersion: i === 0 ? "1.4.2" : `1.3.${7 - i}`,
    status: "active",
    trustLevel: "standard",
    firstSeenAt: iso(-(60 - i * 7) * DAY),
    lastSeenAt: iso(-(i * 9) * DAY),
    approvedAt: iso(-(60 - i * 7) * DAY),
  })),
  /** A device the UI should flag for review. */
  attention: [{
    id: "dev_blocked",
    name: "Unknown Windows PC",
    platform: "windows",
    architecture: "x64",
    status: "blocked",
    trustLevel: "blocked",
    lastSeenAt: iso(-30 * DAY),
  }],
};

/**
 * Sessions are created per sign-in, so a real account accumulates many for one
 * browser. `many` reproduces that: 24 sign-ins from one laptop, two from a
 * phone, one from somewhere unfamiliar — the case grouping exists for.
 */
export const sessions = {
  many: [
    ...Array.from({ length: 24 }, (_, i) => ({
      id: `ses_chrome_${i + 1}`,
      current: i === 0,
      type: "web",
      browser: "Chrome",
      platform: "macOS",
      approximateLocation: "Tashkent, UZ",
      createdAt: iso(-(i * 2) * DAY),
      lastSeenAt: iso(-(i * 3) * 60 * 60 * 1000),
    })),
    ...Array.from({ length: 2 }, (_, i) => ({
      id: `ses_safari_${i + 1}`,
      current: false,
      type: "web",
      browser: "Safari",
      platform: "iOS",
      approximateLocation: "Tashkent, UZ",
      createdAt: iso(-(i + 3) * DAY),
      lastSeenAt: iso(-(i + 1) * DAY),
    })),
    {
      id: "ses_unfamiliar",
      current: false,
      type: "web",
      browser: "Firefox",
      platform: "Windows",
      approximateLocation: "Almaty, KZ",
      createdAt: iso(-20 * DAY),
      lastSeenAt: iso(-18 * DAY),
    },
  ],
};

const freeBilling = {
  workspaceId: workspace.id,
  canManageBilling: true,
  availableActions: { canCheckout: true, canUpgrade: true, canOpenPortal: false },
  subscription: { planKey: "free", planName: "Free", status: "active" },
  entitlements: { booleans: { "agents.sales_operator.instagram_enabled": true } },
  usage: [
    { metric: "monthly_slides", used: 12, limit: 50, remaining: 38 },
    { metric: "team_members", used: 1, limit: 3, remaining: 2 },
    { metric: "sales_agent_channels", used: 0, limit: 1, remaining: 1 },
  ],
};

export const billing = {
  free: freeBilling,

  /** Paid plan, portal available, near a usage limit. */
  paid: {
    ...freeBilling,
    availableActions: { canUpgrade: true, canDowngrade: true, canCancel: true, canOpenPortal: true },
    subscription: {
      planKey: "pilot",
      planName: "Pilot",
      status: "active",
      currentPeriodEnd: iso(21 * DAY),
    },
    usage: [
      { metric: "monthly_slides", used: 412, limit: 2000, remaining: 1588 },
      { metric: "team_members", used: 4, limit: 10, remaining: 6 },
      { metric: "sales_agent_channels", used: 1, limit: 3, remaining: 2 },
    ],
  },

  /** Entitlement flag explicitly off — Connect must be disabled with a reason. */
  instagramDisabled: {
    ...freeBilling,
    entitlements: { booleans: { "agents.sales_operator.instagram_enabled": false } },
  },
};

export const invoices = {
  empty: { items: [], page: 1, limit: 10, total: 0, hasNextPage: false },
  some: {
    items: [1, 2, 3].map((n) => ({
      id: `inv_${n}`,
      number: `SAMPLE-00${n}`,
      status: "paid",
      amountPaid: 4900,
      currency: "usd",
      createdAt: iso(-n * 30 * DAY),
      hostedInvoiceUrl: "https://example.invalid/invoice",
      invoicePdfUrl: "https://example.invalid/invoice.pdf",
    })),
    page: 1,
    limit: 10,
    total: 3,
    hasNextPage: false,
  },
};

const owner = { id: "mem_1", displayName: "Sample Operator", email: user.primaryEmail, role: "owner", status: "active", lastSeenAt: iso(-60 * 1000) };

export const members = {
  /** Nobody invited yet — the "Invite a teammate" step stays pending. */
  solo: [owner],
  team: [
    owner,
    { id: "mem_2", displayName: "Sample Teammate", email: "teammate@example.invalid", role: "member", status: "invited", lastSeenAt: null },
  ],
};

/**
 * Account security summary.
 *
 * emailVerified and passwordConfigured are stated explicitly because Home's
 * checklist treats an absent field as unknown and keeps the step pending — so
 * leaving them out would silently change what the screenshots show.
 */
export const security = {
  verified: {
    emailVerified: true,
    passwordConfigured: true,
    authenticationMethods: ["email_password"],
    lastPasswordChangedAt: iso(-45 * DAY),
    activeSessionCount: sessions.many.length,
    sessions: sessions.many,
  },
  unverified: {
    emailVerified: false,
    passwordConfigured: false,
    authenticationMethods: ["google"],
    lastPasswordChangedAt: null,
    activeSessionCount: 1,
    sessions: sessions.many.slice(0, 1),
  },
};

/** Permission sets, to exercise the gated states. */
export const permissions = {
  owner: ["sales_operator.channel.manage", "sales_operator.install", "sales_operator.manage"],
  readOnly: [] as string[],
};
