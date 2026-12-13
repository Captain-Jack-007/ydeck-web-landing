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

/** A conversation row as the list route returns it today. */
type FixtureConversation = {
  id: string;
  provider: string;
  connectionId: string;
  status: string;
  unreadCount: number;
  detectedIntent: string | null;
  priority: string;
  assignedManagerId: string | null;
  manualTakeoverActive: boolean;
  summary: string | null;
  lastMessageAt: string | null;
  lastCustomerMessageAt: string | null;
  closedAt: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  customer: { displayName: string | null; username: string | null };
  channel: { provider: string; accountName: string | null; username: string | null };
  lead: { status: string; score: number } | null;
  mode: "human_takeover" | "ai_active";
  latestMessage: { text: string | null; kind: string; direction: string; at: string } | null;
  needsAttention: boolean;
};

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
    lastPasswordChangedAt: at(-50 * DAY),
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
    { id: "s1", current: true, type: "web", browser: "Chrome", platform: "macOS", approximateLocation: "Tashkent", createdAt: at(-10 * DAY), lastSeenAt: at(0) },
    { id: "s2", current: false, type: "web", browser: "Safari", platform: "iPhone", approximateLocation: "Tashkent", createdAt: at(-20 * DAY), lastSeenAt: at(-5 * 60 * 60 * 1000) },
    { id: "s3", current: false, type: "web", browser: "Chrome", platform: "Windows", approximateLocation: "Samarkand", createdAt: at(-40 * DAY), lastSeenAt: at(-3 * DAY) },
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
    payment: { state: "healthy", nextBillingAt: "2026-11-01T00:00:00.000Z", lastPaidAt: "2026-10-01T00:00:00.000Z", currency: "usd" },
    entitlements: { booleans: { "agents.sales_operator.instagram_enabled": true } },
    usage: [
      { metric: "monthly_slides", used: 412, limit: PLANS.business.slides, remaining: PLANS.business.slides - 412, periodEnd: "2026-11-01T00:00:00.000Z" },
      { metric: "team_members", used: 4, limit: PLANS.business.members, remaining: 6 },
      { metric: "sales_agent_channels", used: 1, limit: PLANS.business.channels, remaining: 2 },
    ],
  },

  invoices: {
    items: [
      { id: "INV-0012", number: "INV-0012", status: "paid", amountPaid: 14900, currency: "usd", createdAt: "2026-10-01T00:00:00.000Z" },
      { id: "INV-0011", number: "INV-0011", status: "paid", amountPaid: 14900, currency: "usd", createdAt: "2026-09-01T00:00:00.000Z" },
      { id: "INV-0010", number: "INV-0010", status: "paid", amountPaid: 2900, currency: "usd", createdAt: "2026-08-01T00:00:00.000Z" },
    ],
    page: 1, limit: 10, total: 3, hasNextPage: false,
  },

  /**
   * GET .../sales-operator/conversations, in the shape the route returns today.
   * Mirrors the mock's CONVS: three needing a person, one the agent is
   * handling with a draft awaiting review.
   */
  conversations: ([
    {
      id: "tm", provider: "instagram", connectionId: "ig1", status: "waiting_for_manager",
      unreadCount: 1, detectedIntent: "pricing", priority: "high",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-9 * 60 * 1000), lastCustomerMessageAt: at(-9 * 60 * 1000),
      closedAt: null, revision: 2, createdAt: at(-60 * 60 * 1000), updatedAt: at(-9 * 60 * 1000),
      customer: { displayName: "Timur M.", username: "timur.m" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: { status: "qualifying", score: 72 },
      mode: "ai_active" as const,
      latestMessage: { text: "Asks for a 15% discount, above policy", kind: "text" as const, direction: "inbound" as const, at: at(-9 * 60 * 1000) },
      needsAttention: true,
    },
    {
      id: "sa", provider: "instagram", connectionId: "ig1", status: "waiting_for_manager",
      unreadCount: 1, detectedIntent: "complaint", priority: "high",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-22 * 60 * 1000), lastCustomerMessageAt: at(-22 * 60 * 1000),
      closedAt: null, revision: 1, createdAt: at(-120 * 60 * 1000), updatedAt: at(-22 * 60 * 1000),
      customer: { displayName: "Sevara A.", username: "sevara.a" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: null,
      mode: "ai_active" as const,
      latestMessage: { text: "Complaint: delivery is 3 days late", kind: "text" as const, direction: "inbound" as const, at: at(-22 * 60 * 1000) },
      needsAttention: true,
    },
    {
      id: "jb", provider: "instagram", connectionId: "ig1", status: "waiting_for_manager",
      unreadCount: 1, detectedIntent: "handoff", priority: "normal",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-38 * 60 * 1000), lastCustomerMessageAt: at(-38 * 60 * 1000),
      closedAt: null, revision: 1, createdAt: at(-45 * 60 * 1000), updatedAt: at(-38 * 60 * 1000),
      customer: { displayName: "Jasur B.", username: "jasur.b" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: null,
      mode: "ai_active" as const,
      latestMessage: { text: "Asked to talk to a person", kind: "text" as const, direction: "inbound" as const, at: at(-38 * 60 * 1000) },
      needsAttention: true,
    },
    {
      id: "dk", provider: "instagram", connectionId: "ig1", status: "active",
      unreadCount: 0, detectedIntent: "financing", priority: "normal",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-27 * 60 * 1000), lastCustomerMessageAt: at(-30 * 60 * 1000),
      closedAt: null, revision: 1, createdAt: at(-90 * 60 * 1000), updatedAt: at(-27 * 60 * 1000),
      customer: { displayName: "Dilnoza K.", username: "dilnoza.k" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: { status: "qualified", score: 88 },
      mode: "ai_active" as const,
      latestMessage: { text: "Qualified · Oslo sofa", kind: "text" as const, direction: "inbound" as const, at: at(-30 * 60 * 1000) },
      needsAttention: false,
    },
    {
      id: "ml", provider: "instagram", connectionId: "ig1", status: "active",
      unreadCount: 0, detectedIntent: "hours", priority: "low",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-50 * 60 * 1000), lastCustomerMessageAt: at(-50 * 60 * 1000),
      closedAt: null, revision: 1, createdAt: at(-55 * 60 * 1000), updatedAt: at(-50 * 60 * 1000),
      customer: { displayName: "Malika L.", username: "malika.l" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: null,
      mode: "ai_active" as const,
      latestMessage: { text: "Asked about opening hours", kind: "text" as const, direction: "inbound" as const, at: at(-50 * 60 * 1000) },
      needsAttention: false,
    },
    {
      id: "rn", provider: "instagram", connectionId: "ig1", status: "qualified",
      unreadCount: 0, detectedIntent: "product", priority: "normal",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-75 * 60 * 1000), lastCustomerMessageAt: at(-75 * 60 * 1000),
      closedAt: null, revision: 1, createdAt: at(-80 * 60 * 1000), updatedAt: at(-75 * 60 * 1000),
      customer: { displayName: "Rustam N.", username: "rustam.n" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: { status: "qualified", score: 81 },
      mode: "ai_active" as const,
      latestMessage: { text: "Qualified · Nordic bed 160", kind: "text" as const, direction: "inbound" as const, at: at(-75 * 60 * 1000) },
      needsAttention: false,
    },
    {
      id: "k1", provider: "instagram", connectionId: "ig1", status: "active",
      unreadCount: 0, detectedIntent: "product", priority: "normal",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-95 * 60 * 1000), lastCustomerMessageAt: at(-95 * 60 * 1000),
      closedAt: null, revision: 1, createdAt: at(-100 * 60 * 1000), updatedAt: at(-95 * 60 * 1000),
      customer: { displayName: "Kamola S.", username: "kamola.s" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: { status: "qualified", score: 70 },
      mode: "ai_active" as const,
      latestMessage: { text: "Kids bunk bed", kind: "text", direction: "inbound", at: at(-95 * 60 * 1000) },
      needsAttention: false,
    },
    {
      id: "k2", provider: "instagram", connectionId: "ig1", status: "closed",
      unreadCount: 0, detectedIntent: "product", priority: "low",
      assignedManagerId: null, manualTakeoverActive: false,
      summary: null,
      lastMessageAt: at(-5 * DAY), lastCustomerMessageAt: at(-5 * DAY),
      closedAt: at(-4 * DAY), revision: 1, createdAt: at(-6 * DAY), updatedAt: at(-4 * DAY),
      customer: { displayName: "Otabek Y.", username: "otabek.y" },
      channel: { provider: "instagram", accountName: "Oslo Furniture", username: "oslo.furniture.uz" },
      lead: { status: "lost", score: 25 },
      mode: "ai_active" as const,
      latestMessage: { text: "Corner sofa, beige", kind: "text", direction: "inbound", at: at(-5 * DAY) },
      needsAttention: false,
    },
  ] as FixtureConversation[]),

  /** Leads, keyed by the conversation they belong to. */
  leads: {
    tm: {
      id: "lead_tm", conversationId: "tm", status: "negotiation", priority: "high", score: 84,
      nextAction: "Confirm volume pricing", fields: { interest: "Bergen dining set ×6", value: "52,800,000 UZS", owner: "Aziza R." },
      assignedManagerId: "m2", revision: 1, createdAt: at(-60 * 60 * 1000), updatedAt: at(-9 * 60 * 1000),
    },
  } as Record<string, unknown>,


  /**
   * GET .../sales-operator/leads, in the shape the route returns today:
   * no customer, interest, city or value on a list row. Mirrors the mock's
   * LEADS, with its five display stages expressed as the server statuses the
   * draft Q4 mapping puts under them.
   */
  leadRows: [
    { conv: "dk", name: "Dilnoza K.", status: "qualified",   score: 78, manager: null, interest: "Oslo sofa, grey",        city: "Samarkand", value: 8_400_000 },
    { conv: "tm", name: "Timur M.",   status: "negotiation", score: 92, manager: "m2", interest: "Bergen dining set ×6",   city: "Tashkent",  value: 52_800_000 },
    { conv: "rn", name: "Rustam N.",  status: "qualified",   score: 55, manager: null, interest: "Nordic bed 160, walnut", city: "Tashkent",  value: 6_100_000 },
    { conv: "sa", name: "Sevara A.",  status: "converted",   score: 70, manager: "m3", interest: "Order #4471 (existing)", city: "Bukhara",   value: 11_250_000 },
    { conv: "ml", name: "Malika L.",  status: "new",         score: 30, manager: null, interest: "Showroom visit",         city: "Namangan",  value: 0 },
    { conv: "jb", name: "Jasur B.",   status: "engaged",     score: 50, manager: null, interest: "Office chairs ×12",      city: "Tashkent",  value: 14_400_000 },
    { conv: "k1", name: "Kamola S.",  status: "qualified",   score: 70, manager: null, interest: "Kids bunk bed",          city: "Tashkent",  value: 4_900_000 },
    { conv: "k2", name: "Otabek Y.",  status: "lost",        score: 25, manager: "m3", interest: "Corner sofa, beige",     city: "Andijan",   value: 0 },
  ].map((row, index) => ({
    id: `lead_${index + 1}`,
    conversationId: row.conv,
    customerIdentityId: `ci_${index + 1}`,
    customerProfileId: `cp_${index + 1}`,
    provider: "instagram",
    connectionId: "ig1",
    status: row.status,
    priority: "normal",
    score: row.score,
    scoreExplanations: [],
    assignedManagerId: row.manager,
    qualifiedAt: null,
    convertedAt: null,
    lostAt: null,
    statusSetByUserId: row.manager,
    statusSetAt: row.manager ? at(-2 * 60 * 60 * 1000) : null,
    revision: 1,
    createdAt: at(-3 * DAY),
    updatedAt: at(-60 * 60 * 1000),
    customer: { displayName: row.name, username: null },
    assignee: row.manager ? { id: row.manager, displayName: row.manager === "m2" ? "Aziza R." : "Bekzod T." } : null,
    interest: row.interest,
    city: row.city,
    value: row.value ? { amount: row.value, currency: "UZS" } : null,
    // The mock's leads were entered by people; one is marked as read from the
    // chat so the provenance marker is exercised.
    interestSetBy: index === 1 ? "agent" : "person",
    citySetBy: "person",
    valueSetBy: row.value ? "person" : null,
    nextAction: index === 1 ? "Customer asked for a person" : null,
    nextActionCode: index === 1 ? "customer_asked_for_person" : null,
    nextActionSetBy: index === 1 ? "agent" : null,
    nextActionSetByUserId: null,
    nextActionSetAt: index === 1 ? at(-30 * 60 * 1000) : null,
    lastActivityAt: at(-(index + 1) * 60 * 60 * 1000),
    waitingSince: index === 1 ? at(-30 * 60 * 1000) : null,
  })),


  /**
   * GET .../sales-operator/activity, in the shape the route returns today.
   * Mirrors the mock's three days of events; the mock's display strings are
   * expressed as the action codes and meta the server really emits.
   */
  activityEvents: [
    { t: "14:21", action: "sales_agent.attention_raised",            actor: null, meta: { reasonCode: "discount_above_policy" } },
    { t: "14:08", action: "sales_agent.attention_raised",            actor: null, meta: { reasonCode: "complaint_repeated" } },
    { t: "14:03", action: "sales_agent.lead_created",                actor: null, meta: { title: "Dilnoza K. · Oslo sofa, grey" } },
    { t: "13:52", action: "sales_agent.suggestion_created",          actor: null, meta: { reasonCode: "asked_for_person" } },
    { t: "09:30", action: "sales_operator.channel.settings_updated", actor: "m2", meta: { provider: "instagram" } },
    { t: "18:10", action: "sales_operator.configuration.updated",    actor: "m3", meta: { title: "Desktop pairing revoked" }, day: -1 },
    { t: "11:00", action: "sales_agent.started",                     actor: null, meta: { status: "running" },               day: -1 },
    { t: "16:45", action: "sales_operator.knowledge.created",        actor: "m3", meta: { title: "Delivery times" },          day: -5 },
    { t: "10:02", action: "sales_operator.lead.updated",             actor: "m1", meta: { toStatus: "qualified" },            day: -5 },
  ].map((row, index) => {
    const day = row.day ?? 0;
    const [hh, mm] = row.t.split(":").map(Number);
    const when = new Date(TODAY + day * DAY);
    when.setUTCHours(hh, mm, 0, 0);
    return {
      id: `act_${index + 1}`,
      action: row.action,
      targetType: "sales_conversation",
      targetId: `t_${index + 1}`,
      actorUserId: row.actor,
      at: when.toISOString(),
      meta: row.meta as Record<string, unknown>,
    };
  }),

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

  permissions: [
    "sales_operator.channel.manage", "sales_operator.install", "sales_operator.manage",
    "sales_operator.conversation.read", "sales_operator.conversation.reply", "sales_operator.conversation.assign",
    "sales_operator.lead.read", "sales_operator.lead.manage",
    "workspace.members.read",
  ],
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
    lastPasswordChangedAt: null,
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
    { id: "s1", current: true, type: "web", browser: "Chrome", platform: "macOS", approximateLocation: "Tashkent", createdAt: at(-10 * DAY), lastSeenAt: at(0) },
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

  conversations: [] as FixtureConversation[],
  leadRows: [] as typeof sample.leadRows,
  activityEvents: [] as typeof sample.activityEvents,
  leads: {} as Record<string, unknown>,

  // No installation yet, which is what the server returns for a fresh workspace.
  overview: null,

  permissions: [
    "sales_operator.channel.manage", "sales_operator.install", "sales_operator.manage",
    "sales_operator.conversation.read", "sales_operator.conversation.reply", "sales_operator.conversation.assign",
    "sales_operator.lead.read", "sales_operator.lead.manage",
    "workspace.members.read",
  ],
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
    // A member keeps conversations and leads and loses channel management. A
    // true viewer has no conversation.read at all; that case is covered by a
    // unit test, because a 404 has nothing to compare against the mock.
    permissions: [
      "sales_operator.conversation.read", "sales_operator.conversation.reply",
      "sales_operator.lead.read",
      "workspace.members.read",
    ],
  };
}


/* --- Conversation take-over cases ------------------------------------------ */

/**
 * Who, if anyone, holds the first conversation.
 *
 * The mock has one flag per conversation (`state: 'you' | 'human' | 'agent'`);
 * the API expresses the same thing as `manualTakeoverActive` plus
 * `assignedManagerId`, so each case is built the way the server would report it.
 */
export type TakeoverCase = "none" | "me" | "someone-else";

/** The signed-in user in the sample fixture. */
export const SAMPLE_USER_ID = "usr_sample";

export function withTakeover(state: MockState, which: TakeoverCase): MockState {
  if (which === "none") return state;
  const [first, ...rest] = state.conversations;
  if (!first) return state;

  return {
    ...state,
    conversations: [
      {
        ...first,
        manualTakeoverActive: true,
        assignedManagerId: which === "me" ? SAMPLE_USER_ID : "m2",
        // Once a person holds it, the server stops flagging it for attention.
        needsAttention: false,
        status: "active",
        revision: first.revision + 1,
      },
      ...rest,
    ],
  };
}
