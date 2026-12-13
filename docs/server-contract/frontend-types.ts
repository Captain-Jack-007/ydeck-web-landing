/**
 * YDeck web console API types — PROPOSAL.
 *
 * Hand-written mirror of docs/api-audit/proposal/openapi.yaml (OpenAPI 3.1, version 0.1.0-proposal).
 * Hand-written, not generated. Two markers, checked against the server on branch `api/web-console`:
 * - LIVE: built and returned by the server today (covered by tests/web-conversations-api.test.ts or
 *   tests/web-console-requests.test.ts). Use it.
 * - NEW: proposed, not built. Do not rely on it. Markers that were not re-checked on 2026-10-04 still say NEW;
 *   when the server and this file disagree, the server is right.
 *
 * Conventions:
 * - Timestamps are ISO-8601 strings (`IsoDateTime`); day buckets are `YYYY-MM-DD` (`IsoDate`).
 * - Errors use `ApiErrorEnvelope`. `safeErrorCode` / `safeErrorMessage` are resource fields, not errors.
 * - New list endpoints return `CursorPage<T>`. Existing Sales lists keep their key (`conversations`,
 *   `leads`, `customers`, `activity`) next to `page`.
 * - Type-only module: no runtime code.
 */

// ------------------------------------------------------------------ primitives

export type IsoDateTime = string;
export type IsoDate = string;
export type Id = string;

// ------------------------------------------------------------------ errors + pagination

export interface ApiError {
  code: ApiErrorCode | (string & {});
  /** English, for logs. Localise by `code`. */
  message: string;
  /** Zod issues for BAD_REQUEST, SalesErrorDetails for Sales Operator errors, otherwise free-form. */
  details?: unknown;
  requestId?: string;
  retryable?: boolean;
}

export interface ApiErrorEnvelope {
  error: ApiError;
}

/** Alias matching the OpenAPI schema name. */
export type ErrorEnvelope = ApiErrorEnvelope;

export interface SalesErrorDetails {
  retryable?: boolean;
  remediation?: string;
  correlationId?: string;
  /** NEW. Present on *_REVISION_CONFLICT. */
  currentRevision?: number;
  /** NEW. Present on CONVERSATION_ALREADY_TAKEN_OVER / CONVERSATION_NOT_TAKEN_OVER_BY_CALLER. */
  takenOverByUserId?: string | null;
}

/** Error codes introduced by the proposal (existing codes live in salesOperator/errors.ts and lib/errors.ts). */
export type ApiErrorCode =
  | 'CONVERSATION_REVISION_CONFLICT'
  | 'CONVERSATION_ALREADY_TAKEN_OVER'
  | 'CONVERSATION_NOT_TAKEN_OVER_BY_CALLER'
  | 'ASSIGNEE_NOT_ELIGIBLE'
  | 'CONVERSATION_ASSIGNEE_REQUIRED'
  | 'LEAD_REVISION_CONFLICT'
  | 'CONFIGURATION_REVISION_CONFLICT'
  | 'METRICS_RANGE_INVALID'
  | 'MEMBER_LIMIT_REACHED'
  | 'ALREADY_MEMBER'
  | 'INVITATION_ALREADY_PENDING'
  | 'INVITATION_NOT_FOUND'
  | 'INVITATION_EXPIRED'
  | 'INVITATION_EMAIL_MISMATCH'
  | 'CHANNEL_LIMIT_REACHED'
  | 'DEVICE_REVOKE_INVALID'
  | 'AGENT_PREVIEW_UNAVAILABLE'
  // existing codes the console handles explicitly
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  | 'WINDOW_CLOSED'
  | 'HUMAN_HANDOFF_REQUIRED'
  | 'SUGGESTION_ALREADY_RESOLVED'
  | 'LEAD_TRANSITION_INVALID'
  | 'PAGINATION_CURSOR_INVALID'
  | 'CONVERSATION_NOT_FOUND'
  | 'LEAD_NOT_FOUND'
  | 'SALES_OPERATOR_NOT_INSTALLED'
  | 'SALES_OPERATOR_ENTITLEMENT_REQUIRED';

/** Codes introduced by the proposal only (OpenAPI `ErrorCode`). */
export type ErrorCode = Extract<ApiErrorCode,
  | 'CONVERSATION_REVISION_CONFLICT' | 'CONVERSATION_ALREADY_TAKEN_OVER' | 'CONVERSATION_NOT_TAKEN_OVER_BY_CALLER'
  | 'ASSIGNEE_NOT_ELIGIBLE' | 'LEAD_REVISION_CONFLICT' | 'CONFIGURATION_REVISION_CONFLICT' | 'METRICS_RANGE_INVALID'
  | 'MEMBER_LIMIT_REACHED' | 'ALREADY_MEMBER' | 'INVITATION_ALREADY_PENDING'
  | 'INVITATION_NOT_FOUND' | 'INVITATION_EXPIRED' | 'INVITATION_EMAIL_MISMATCH' | 'CHANNEL_LIMIT_REACHED'
  | 'DEVICE_REVOKE_INVALID' | 'AGENT_PREVIEW_UNAVAILABLE'>;

export interface CursorPageInfo {
  hasMore: boolean;
  nextCursor: string | null;
}

export interface CursorPage<T> {
  items: T[];
  page: CursorPageInfo;
}

export interface UserRef {
  id: Id;
  displayName: string | null;
}

export interface Money {
  amount: number;
  /** ISO 4217, e.g. "UZS", "USD". */
  currency: string;
}

// ------------------------------------------------------------------ enums

export type ChannelProvider = 'telegram' | 'instagram' | 'facebook';
export type CustomerLanguage = 'uz' | 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'en' | 'zh' | 'unknown';
export type ConfigLanguage = 'uz' | 'ru' | 'en';
export type Priority = 'low' | 'normal' | 'high' | 'urgent';
export type ConversationStatus =
  | 'active' | 'waiting_for_customer' | 'waiting_for_manager' | 'qualified'
  | 'converted' | 'closed' | 'spam' | 'blocked';
/** PROPOSAL, pending product approval. Derived by the server. */
export type ConsoleConversationState = 'needs_person' | 'agent_handling' | 'taken_over' | 'closed';
export type LeadStatus =
  | 'new' | 'engaged' | 'qualifying' | 'qualified' | 'handed_off' | 'appointment_booked'
  | 'negotiation' | 'converted' | 'lost' | 'spam' | 'blocked';
/** PROPOSAL, pending product approval. Derived from LeadStatus. */
export type ConsoleLeadStage = 'new' | 'qualified' | 'negotiating' | 'won' | 'lost';
export type MessageActor = 'customer' | 'ai_agent' | 'human_manager' | 'system';
export type MessageKind = 'text' | 'internal_note' | 'system_event' | 'attachment';
export type MessageDirection = 'inbound' | 'outbound' | 'internal';
export type DeliveryStatus = 'received' | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'restricted';
export type SuggestionStatus = 'pending' | 'accepted' | 'dismissed';
export type ChannelConnectionStatus =
  | 'not_connected' | 'connecting' | 'account_selection_required' | 'permission_validation_required'
  | 'active' | 'paused' | 'degraded' | 'authorization_expired' | 'permission_missing'
  | 'webhook_error' | 'disconnected';
export type ChannelCapability =
  | 'receive_text' | 'send_text' | 'receive_image' | 'send_image' | 'receive_document' | 'send_document'
  | 'read_receipt' | 'delivery_receipt' | 'typing_indicator' | 'message_reply' | 'quick_replies'
  | 'persistent_menu' | 'customer_profile' | 'conversation_window_restricted';
export type RuntimeState = 'stopped' | 'starting' | 'running' | 'paused' | 'degraded' | 'stopping' | 'error';
export type HealthState = 'healthy' | 'degraded' | 'needs_attention';
export type HandoffStatus =
  | 'requested' | 'queued' | 'assigned' | 'accepted' | 'active' | 'resolved' | 'returned_to_agent' | 'expired';
export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';
export type AssignableRole = 'admin' | 'member' | 'viewer';
export type HandoffRuleId =
  | 'discount_above_threshold' | 'complaint' | 'asks_for_person' | 'product_not_in_catalogue' | 'outside_business_hours';
export type EscalationReasonCode =
  | HandoffRuleId
  | 'low_confidence' | 'high_value_lead' | 'knowledge_missing' | 'policy_blocked' | 'manager_takeover' | 'other';
export type EscalationSource = 'agent' | 'rule' | 'member';
/** Stage 1. Why the agent flagged a conversation for the team. It keeps replying while a flag is open. */
export type AttentionReason = 'no_approved_answer' | 'complaint' | 'asked_for_person' | 'other';
/** no_approved_answer → normal, complaint → high, asked_for_person → urgent. Email goes out for high and urgent only. */
export type AttentionPriority = 'normal' | 'high' | 'urgent';
export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type ActorType = 'agent' | 'member' | 'system';
export type AgentDecisionType = 'replied' | 'drafted' | 'escalated' | 'skipped';
export type FollowUpStatus = 'scheduled' | 'pending_approval' | 'sending' | 'sent' | 'completed' | 'cancelled' | 'failed';

export type WorkspacePermission =
  | 'workspace.read' | 'workspace.update'
  | 'member.read' | 'member.add' | 'member.remove' | 'member.role.update'
  | 'deck.create' | 'deck.read' | 'deck.update' | 'deck.delete'
  | 'job.create' | 'job.read' | 'job.update'
  | 'asset.read' | 'asset.create' | 'asset.delete'
  | 'device.create' | 'device.read' | 'device.manage'
  | 'pack.read' | 'pack.manage'
  | 'branding.read' | 'branding.update'
  | 'preference.read' | 'preference.update'
  | 'billing.read' | 'billing.manage'
  | 'sales_operator.install' | 'sales_operator.manage' | 'sales_operator.channel.manage'
  | 'sales_operator.configuration.manage' | 'sales_operator.conversation.read'
  | 'sales_operator.conversation.reply' | 'sales_operator.lead.read' | 'sales_operator.lead.manage'
  | 'sales_operator.analytics.read' | 'sales_operator.analytics.export'
  | 'report_intelligence.run.create' | 'report_intelligence.run.read' | 'report_intelligence.run.cancel'
  | 'report_intelligence.run.review' | 'report_intelligence.document.read'
  | 'report_intelligence.document.edit' | 'report_intelligence.document.review'
  | 'report_intelligence.document.publish' | 'report_intelligence.document.export'
  | 'report_intelligence.document.artifact.read' | 'report_intelligence.document.presentation'
  | 'report_intelligence.template.manage'
  | 'sales_operator.operator.use'
  /** Owners and admins. Members may assign or unassign only themselves. */
  | 'sales_operator.conversation.assign'
  // NEW (proposal, not built)
  | 'workspace.activity.read';

/** OpenAPI `PermissionString`. */
export type PermissionString = WorkspacePermission;

// ------------------------------------------------------------------ runtime + channels

export interface RuntimeChannel {
  id: Id;
  provider: ChannelProvider;
  accountName: string;
  username: string | null;
  status: ChannelConnectionStatus;
  automatedRepliesEnabled: boolean;
  lastInboundEventAt: IsoDateTime | null;
  lastHealthyAt: IsoDateTime | null;
  lastErrorAt: IsoDateTime | null;
  safeErrorCode: string | null;
}

export interface RuntimeStatus {
  worker: { workerId: string; displayName: 'Sales Agent'; runtimeKind: 'cloud' };
  status: RuntimeState;
  startedAt: IsoDateTime | null;
  stoppedAt: IsoDateTime | null;
  pausedAt: IsoDateTime | null;
  stateChangedAt: IsoDateTime | null;
  lastActivityAt: IsoDateTime | null;
  health: HealthState;
  safeErrorCode: string | null;
  autoReplyEnabled: boolean;
  autoReplyConfigured: boolean;
  connectedChannels: number;
  pendingApprovals: number;
  needsAttention: number;
  attention: {
    totalSemantics: 'unique_attention_subjects';
    categoryCountsMayOverlap: true;
    overlappingFindingCount: number;
    activeHandoffs: number;
    failedMessages: number;
    overdueFollowUps: number;
    unhealthyChannels: number;
  };
  channels: RuntimeChannel[];
}

export interface ReadinessIssue {
  code: 'PACKAGE_DISABLED' | 'CONFIGURATION_REQUIRED' | 'CHANNEL_REQUIRED' | 'KNOWLEDGE_REQUIRED';
  blocking: boolean;
  message: string;
}

export interface RuntimeReadiness {
  ready: boolean;
  issues: ReadinessIssue[];
  blocking: ReadinessIssue[];
  warnings: ReadinessIssue[];
  checks: { packageEnabled: boolean; configuration: boolean; activeChannels: number; approvedKnowledge: number };
}

export interface ChannelConnection {
  id: Id;
  provider: ChannelProvider;
  status: ChannelConnectionStatus;
  externalAccountId: string;
  accountName: string;
  username: string | null;
  accountType: string | null;
  imageUrl: string | null;
  linkedBusinessName: string | null;
  grantedScopes: string[];
  capabilities: ChannelCapability[];
  inboundIngestionEnabled: boolean;
  automatedRepliesEnabled: boolean;
  connectedAt: IsoDateTime | null;
  disconnectedAt: IsoDateTime | null;
  authorizationExpiresAt: IsoDateTime | null;
  /** Instagram only. */
  account?: { providerAccountId: string; username: string | null; displayName: string; accountType: string | null };
  /** Instagram only. */
  permissions?: { basic: boolean; messaging: boolean; comments: boolean; insights: boolean };
  /** Instagram only. */
  webhook?: { configured: boolean; subscribed: boolean; status: string; subscribedAt: IsoDateTime | null };
  /** Instagram only. */
  token?: { status: 'valid' | 'expired' | 'invalid' | 'missing'; expiresAt: IsoDateTime | null };
  lastInboundEventAt: IsoDateTime | null;
  lastOutboundDeliveryAt: IsoDateTime | null;
  lastHealthCheckAt: IsoDateTime | null;
  lastHealthyAt: IsoDateTime | null;
  lastErrorAt: IsoDateTime | null;
  /** Last failure of this connection (resource field, not the error envelope). */
  safeErrorCode: string | null;
  safeErrorMessage: string | null;
  revision: number;
}

export interface ChannelConnectionWithHealth extends ChannelConnection {
  health: Record<string, unknown>;
}

export interface ChannelConnectionList {
  connections: ChannelConnection[];
}

export interface MetaBeginRequest {
  provider: 'instagram' | 'facebook';
  authorizationPurpose?: 'messaging' | 'instagram_social_intelligence';
  redirectTarget: string;
}

export interface MetaBeginResponse {
  provider: 'instagram' | 'facebook';
  authorizationSessionId: string;
  authorizationUrl: string;
  expiresAt: IsoDateTime;
}

export interface MetaAssetList {
  assets: Array<Record<string, unknown>>;
}

export interface MetaConfirmRequest {
  authorizationSessionId: string;
  provider: 'instagram' | 'facebook';
  externalAccountIds: string[];
}

export interface ChannelSettingsRequest {
  automatedRepliesEnabled: boolean;
}

// ------------------------------------------------------------------ overview + metrics

export type AttentionItemType =
  | 'PENDING_APPROVAL' | 'HANDOFF_REQUESTED' | 'FAILED_REPLY' | 'OVERDUE_FOLLOWUP'
  // NEW
  | 'CHANNEL_ERROR' | 'AUTHORIZATION_EXPIRING' | 'CHANNEL_PAUSED' | 'AGENT_HANDOFF';

export interface AttentionItem {
  type: AttentionItemType;
  relatedTypes: AttentionItemType[];
  severity: 'warning' | 'critical';
  /** `channel_connection` is NEW. */
  entityType: 'conversation' | 'follow_up' | 'channel_connection';
  entityId: Id;
  createdAt: IsoDateTime;
  explanation: string;
  recommendedAction: string;
}

export interface Attention {
  total: number;
  totalSemantics: 'unique_attention_subjects';
  categoryCountsMayOverlap: true;
  overlappingFindingCount: number;
  pendingApprovals: number;
  activeHandoffs: number;
  failedMessages: number;
  overdueFollowUps: number;
  items: AttentionItem[];
}

export interface OperationalChannel {
  /** NEW. */
  connectionId: Id;
  provider: ChannelProvider;
  displayName: string | null;
  username: string | null;
  status: ChannelConnectionStatus;
  automatedRepliesEnabled: boolean;
  lastInboundEventAt: IsoDateTime | null;
  lastHealthyAt: IsoDateTime | null;
  lastErrorAt: IsoDateTime | null;
  safeErrorCode: string | null;
}

export interface SalesActivityEntry {
  id: Id;
  action: string;
  targetType: string | null;
  targetId: string | null;
  actorUserId: Id | null;
  at: IsoDateTime;
  meta: Record<string, unknown>;
}

export interface OverviewPeriodSummary {
  conversationsCreated: number;
  inboundMessages: number;
  outboundMessages: number;
  customersCreated: number;
  leadsCreated: number;
  leadsCreatedAndCurrentlyQualifiedOrBeyond: number;
  leadsCreatedAndCurrentlyConverted: number;
  leadsCreatedAndCurrentlyLost: number;
}

export type OverviewPeriodKey = 'today' | 'yesterday' | 'last_7_days' | 'last_30_days';

export interface OverviewQuery {
  period?: OverviewPeriodKey;
  from?: IsoDateTime;
  to?: IsoDateTime;
  timezone?: string;
}

export interface Overview {
  package: { packageId: 'ydeck.sales-operator'; displayName: 'Sales Operator'; objectType: 'agent' };
  runtime: RuntimeStatus;
  operational: {
    asOf: IsoDateTime;
    scope: 'workspace_current';
    conversations: { total: number; active: number; waitingForManager: number; byStatus: Record<ConversationStatus, number> };
    customers: { total: number };
    leads: {
      total: number;
      new: number;
      qualified: number;
      qualifiedSemantics: 'qualified_or_beyond';
      byStatus: Record<LeadStatus, number>;
    };
    attention: Attention;
    channels: OperationalChannel[];
  };
  period: { key: OverviewPeriodKey | 'custom'; timezone: string; from: IsoDateTime; to: IsoDateTime };
  periodSummary: OverviewPeriodSummary;
  /** NEW. */
  resolution: { resolvedByAgent: number; handedToTeam: number };
  /** NEW. `medianSeconds` is null when sampleSize is 0. */
  firstResponse: { medianSeconds: number | null; sampleSize: number };
  /** NEW. Current, not period-bound. */
  waiting: { count: number; oldestSince: IsoDateTime | null };
  /** @deprecated legacy duplicate of period data. */
  today?: Record<string, unknown>;
  /** @deprecated same as runtime.channels. */
  channels?: RuntimeChannel[];
  /** @deprecated same as operational.leads.byStatus. */
  pipeline?: Record<LeadStatus, number>;
  needsAttention: {
    total: number;
    totalSemantics: 'unique_attention_subjects';
    categoryCountsMayOverlap: true;
    overlappingFindingCount: number;
    counts: {
      pendingApprovals: number;
      activeHandoffs: number;
      failedMessages: number;
      overdueFollowUps: number;
      /** NEW. */
      channelIssues: number;
      /** NEW. */
      agentHandoffs: number;
    };
    items: AttentionItem[];
  };
  recentActivity: SalesActivityEntry[];
  insights: { recommendations: Array<Record<string, unknown>>; totalActiveRecommendations: number };
}

export interface DailyMetricsQuery {
  from: IsoDate;
  to: IsoDate;
  timezone?: string;
}

export interface DailyMetricsDay {
  date: IsoDate;
  conversations: number;
  resolvedByAgent: number;
  handedToTeam: number;
  leadsQualified: number;
}

export interface DailyMetrics {
  timezone: string;
  from: IsoDate;
  to: IsoDate;
  days: DailyMetricsDay[];
}

// ------------------------------------------------------------------ configuration

export interface LocalizedText {
  uz: string;
  ru: string;
  en: string;
}

export interface LeadFieldDefinition {
  key: string;
  label: Partial<Record<ConfigLanguage, string>>;
  type: 'text' | 'phone' | 'number' | 'currency' | 'date' | 'boolean' | 'select';
  enabled: boolean;
  required: boolean;
  allowedValues?: string[];
  question: Partial<Record<ConfigLanguage, string>>;
}

export interface FollowUpStep {
  id: string;
  trigger: 'lead_created' | 'customer_inactive' | 'manager_requested';
  delayMinutes: number;
  allowedProviders: ChannelProvider[];
  template: LocalizedText;
  allowedWindow: { start: string; end: string };
  timezone: string;
  maximumAttempts: number;
  stopConditions: Array<
    | 'customer_replied' | 'customer_opted_out' | 'customer_blocked' | 'manager_takeover' | 'lead_converted'
    | 'lead_lost' | 'conversation_closed' | 'channel_disconnected' | 'authorization_expired' | 'attempt_limit_reached'
  >;
  approvalMode: 'automatic' | 'manager_approval';
  templateVersion: number;
}

/** NEW. `params.thresholdPercent` is required for discount_above_threshold only. */
export interface HandoffRule {
  id: HandoffRuleId;
  enabled: boolean;
  params: { thresholdPercent?: number };
}

export interface BusinessHoursEntry {
  day: Weekday;
  /** "HH:MM" */
  open: string;
  /** "HH:MM" or "24:00" */
  close: string;
}

/** NEW. */
export interface VoiceSettings {
  tone: string;
  replyLanguages: ConfigLanguage[];
  businessHours: BusinessHoursEntry[];
  timezone: string;
}

export interface SalesOperatorConfiguration {
  businessProfile: {
    companyName: string;
    industry?: string;
    description?: string;
    branches?: string[];
    workingHours?: string;
    contactDetails?: string;
    languages: ConfigLanguage[];
    website?: string;
    serviceArea?: string;
    /** Persona. IANA time zone for `workingHours` (e.g. "Asia/Tashkent"); without it the owner's account time zone is used. 400 if unknown. */
    timezone?: string;
  };
  qualificationFields: LeadFieldDefinition[];
  behavior: {
    tone: string;
    /**
     * Persona: sent inside the greeting at the start of a conversation, after 24 h without messages and after a hand-back,
     * and as the answer to "Are you a bot?". `{business}` = business name. Must still say the customer is talking to an
     * assistant/bot, and must not mention a person or a hand-over: otherwise 422 PERSONA_SETTING_INVALID.
     */
    disclosure: LocalizedText;
    /** Persona: "Hi! How can I help?". The disclosure is inserted after its first sentence. Same hand-over rule. */
    greeting: LocalizedText;
    maximumQuestionsBeforeHandoff: number;
    responseDelaySeconds: number;
    /** Persona: added when the agent leaves something for the team outside working hours. `{hours}` = business profile working hours. */
    outOfHoursResponse: LocalizedText;
    restrictedTopics: string[];
    prohibitedPromises: string[];
    discountPolicy: string;
    stopPhrases: string[];
    minimumConfidence: number;
  };
  handoff: {
    destinationTeam: string;
    managerIds: string[];
    highValueLeadThreshold: number;
    complaintEscalation: boolean;
    returnRequiresExplicitAction: true;
  };
  followUps: { enabled: boolean; steps: FollowUpStep[] };
  /** NEW. Optional on PUT; always present on GET. */
  handoffRules?: HandoffRule[];
  /** NEW. Optional on PUT; always present on GET. */
  voice?: VoiceSettings;
}

export interface ConfigurationResponse {
  configuration: SalesOperatorConfiguration;
  completedSteps: string[];
  /** GET only. */
  launchedAt?: IsoDateTime | null;
  /** 0 when never saved. */
  revision: number;
}

export interface ConfigurationUpdateRequest {
  configuration: SalesOperatorConfiguration;
  completedSteps: string[];
  /** NEW (optional). */
  expectedRevision?: number;
}

// ------------------------------------------------------------------ conversations

export interface Conversation {
  id: Id;
  provider: ChannelProvider;
  connectionId: Id;
  customerIdentityId: Id;
  externalThreadId: string;
  status: ConversationStatus;
  /** Derived inbox state. taken_over > closed (closed, blocked, spam) > needs_person (attention flag open) > agent_handling. */
  state: ConsoleConversationState;
  /** Shared counter used by Desktop; cleared by anyone's POST /read. */
  unreadCount: number;
  /** Inbound messages after the caller's read position (POST /read), capped at 99; before their first read, = min(unreadCount, 99). */
  unreadForCaller: number;
  detectedLanguage: CustomerLanguage;
  detectedIntent: string | null;
  priority: Priority;
  assignedManagerId: Id | null;
  manualTakeoverActive: boolean;
  /**
   * LIVE. Written by the agent once the conversation has had no new message for 30 minutes, and again after
   * newer messages: what the customer wants, where it got to, what is open. Contact details are removed.
   * null until the first read, or when there is nothing about a purchase.
   */
  summary: string | null;
  /** LIVE. `at` = when `summary` and the lead's agent-filled fields were last brought up to date. Absent until the first read. */
  analysis?: { at: IsoDateTime | null };
  lastMessageAt: IsoDateTime | null;
  lastCustomerMessageAt: IsoDateTime | null;
  lastAgentMessageAt: IsoDateTime | null;
  closedAt: IsoDateTime | null;
  /** When the open attention flag was raised; set only while state is needs_person. */
  waitingSince: IsoDateTime | null;
  /** Stage 1. The latest attention flag (open or resolved), or null if there never was one. Open = resolvedAt null. */
  attention: Attention | null;
  assignedAt?: IsoDateTime | null;
  assignedByUserId?: Id | null;
  revision: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/** 422 PERSONA_SETTING_INVALID on PUT /configuration: `error.details.issues`. */
export interface PersonaSettingIssue {
  field: 'disclosure' | 'greeting' | 'outOfHoursResponse';
  language: 'uz' | 'ru' | 'en';
  reason: 'disclosure_missing' | 'mentions_handover' | 'claims_to_be_human' | 'mentions_ai';
}

/** Stage 1. */
export interface Attention {
  reason: AttentionReason;
  priority: AttentionPriority;
  /** The customer message that raised (or last escalated) the flag. */
  triggeringMessageId: Id | null;
  /** no_approved_answer only: the customer's question with phone numbers and emails removed (≤ 1000 chars). */
  openQuestion: string | null;
  createdAt: IsoDateTime;
  resolvedAt: IsoDateTime | null;
  /** take_over: a member took the conversation over; resolved: a member marked it done; follow_up: the agent answered it after knowledge was approved. */
  resolvedBy: { type: 'member'; userId: Id; method: 'resolved' | 'take_over' } | { type: 'agent'; userId: null; method: 'follow_up' } | null;
  /** Internal: the highest priority already emailed. Ignore. */
  notifiedPriority?: AttentionPriority | null;
}

/** Stage 1. GET /conversations/attention/count — for the nav badge. Open flags in conversations nobody has taken over. */
export interface AttentionCountResponse {
  open: number;
  byPriority: Record<AttentionPriority, number>;
}

/** Stage 1. POST /conversations/{id}/attention/resolve — members and above. 409 ATTENTION_NOT_OPEN, 409 CONVERSATION_REVISION_CONFLICT. */
export interface AttentionResolveRequest {
  expectedRevision: number;
}
/** The conversation, with the resolved flag. */
export type AttentionResolveResponse = Conversation;

export interface ConversationListItem extends Conversation {
  customer: { displayName: string | null; username: string | null; /** Always null for now. */ avatarUrl: null };
  channel: { provider: ChannelProvider; accountName: string | null; username: string | null; status: ChannelConnectionStatus | null };
  lead: { status: LeadStatus; score: number } | null;
  /** Kept for older clients: 'handoff_requested' now means "an attention flag is open"; the agent keeps replying. Prefer `state`. */
  mode: 'human_takeover' | 'handoff_requested' | 'ai_active';
  latestMessage: { text: string | null; kind: MessageKind; direction: MessageDirection | null; at: IsoDateTime } | null;
  needsAttention: boolean;
  assignee: UserRef | null;
}

/** POST /conversations/{id}/assign response. */
export type AssignResponse = Conversation & { assignee: UserRef | null };

export interface ConversationListQuery {
  /** Prefix of a word of the customer's name or of their username (2–120 characters, case-insensitive; no Latin/Cyrillic transliteration). */
  q?: string;
  /** `me`, a member's user id, or `none`. */
  assignee?: 'me' | 'none' | (string & {});
  /** Comma-separated on the wire, e.g. state=needs_person,taken_over. */
  state?: ConsoleConversationState[];
  /** Stage 1. `open`: only open attention flags in conversations nobody has taken over (same set as the count). */
  attention?: 'open';
  provider?: ChannelProvider;
  connectionId?: Id;
  status?: ConversationStatus;
  managerId?: Id;
  language?: CustomerLanguage;
  intent?: string;
  priority?: Priority;
  customerId?: Id;
  leadId?: Id;
  unread?: boolean;
  needsAttention?: boolean;
  humanTakeover?: boolean;
  pendingSuggestion?: boolean;
  from?: IsoDateTime;
  to?: IsoDateTime;
  cursor?: string;
  limit?: number;
}

export interface ConversationListResponse {
  conversations: ConversationListItem[];
  page: CursorPageInfo;
}

/** LIVE. */
export interface ReplyWindow {
  /** null for Telegram (no window) or no inbound message yet. */
  closesAt: IsoDateTime | null;
  isOpen: boolean;
  /** Only when the Meta Human Agent feature is approved; otherwise null. */
  humanAgentClosesAt: IsoDateTime | null;
}

/** LIVE. Filled whenever an attention flag is open; null otherwise. */
/** Stage 1: the open attention flag in this older shape (reasonCode = AttentionReason, source 'agent'); null when none is open. Prefer `conversation.attention`. */
export interface Escalation {
  reasonCode: EscalationReasonCode | AttentionReason;
  reasonText: string;
  detectedAt: IsoDateTime;
  source: EscalationSource;
  handoffId?: Id | null;
  decisionId?: Id | null;
}

/** LIVE. */
export interface ConversationCustomer {
  customerId?: Id | null;
  displayName: string | null;
  username: string | null;
  avatarUrl: string | null;
  language: CustomerLanguage;
  city: string | null;
}

export interface HandoffRecord {
  id: Id;
  conversationId: Id;
  leadId: Id | null;
  status: HandoffStatus;
  reasonCode: EscalationReasonCode | (string & {});
  reason: string;
  assignedManagerId: Id | null;
  requestedAt: IsoDateTime;
  acceptedAt: IsoDateTime | null;
  resolvedAt: IsoDateTime | null;
  returnedAt: IsoDateTime | null;
  revision: number;
  createdAt?: IsoDateTime;
  updatedAt?: IsoDateTime;
}

export interface TakeoverResult extends HandoffRecord {
  /** LIVE. */
  conversationRevision: number;
}

export interface FollowUp {
  id: Id;
  leadId: Id | null;
  conversationId: Id;
  scheduledAt: IsoDateTime;
  status: FollowUpStatus;
  attempts: number;
  safeErrorCode: string | null;
  cancellationReason: string | null;
}

/** NEW. */
export interface MessageAuthor {
  type: MessageActor;
  user: UserRef | null;
}

export interface Message {
  id: Id;
  conversationId: Id;
  direction: MessageDirection;
  actor: MessageActor;
  /** `user` is set for messages and notes written by a member, and for system events a member caused. */
  author: MessageAuthor;
  kind: MessageKind;
  text: string | null;
  attachments: Array<Record<string, unknown>>;
  sentAt: IsoDateTime;
  createdAt: IsoDateTime;
  deliveryStatus: DeliveryStatus;
  suggestionStatus: SuggestionStatus | null;
  /** LIVE. What the message is for; label it by this, never by reading the text. */
  purpose: MessagePurpose;
  safeErrorCode: string | null;
}

/**
 * LIVE. `holding_message`: the "we'll get back to you" template sent in place of a reply.
 * `will_buy_check_in`: the one check-in to a customer who said they will buy. `follow_up`: a scheduled
 * follow-up, or the answer sent to a waiting customer once the knowledge was approved. `agent_draft`: waiting
 * for a person, or discarded. `human`: written by a member. New values may be added: treat an unknown one as
 * `agent_reply` for an agent message.
 */
export type MessagePurpose =
  | 'customer' | 'agent_reply' | 'agent_draft' | 'holding_message' | 'will_buy_check_in' | 'follow_up'
  | 'human' | 'note' | 'system';

/** Oldest-first within a page; `nextCursor` pages to older messages. */
export type MessagePage = CursorPage<Message>;

export interface ConversationDetail {
  conversation: Conversation;
  messages: Message[];
  messagesPage: CursorPageInfo;
  customerIdentity: Record<string, unknown> | null;
  customerProfile: Record<string, unknown> | null;
  lead: Lead | null;
  handoff: HandoffRecord | null;
  followUps: FollowUp[];
  pendingSuggestion: Message | null;
  channelAccount: {
    id: Id;
    provider: ChannelProvider;
    accountName: string;
    username: string | null;
    capabilities: ChannelCapability[];
    status: ChannelConnectionStatus;
  } | null;
  /** LIVE. */
  replyWindow: ReplyWindow;
  /** LIVE. */
  escalation: Escalation | null;
  /** LIVE. */
  customer: ConversationCustomer;
  /** LIVE. */
  revision: number;
}

export interface ExpectedRevisionRequest {
  expectedRevision: number;
}

export interface AssignRequest {
  userId: Id | null;
  expectedRevision: number;
}

export interface ReadRequest {
  lastReadMessageId?: Id;
}

export interface ReadState {
  conversationId: Id;
  lastReadMessageId: Id | null;
  readAt: IsoDateTime;
  unreadForCaller: number;
}

export interface SendMessageRequest {
  text: string;
  /** Optional, but send it: one UUID per user action, reused on retry, so a retry never sends twice. */
  idempotencyKey?: string;
  expectedRevision?: number;
}

export interface NoteRequest {
  note: string;
}

// ------------------------------------------------------------------ drafts

export interface Suggestion {
  id: Id;
  conversationId: Id;
  provider: ChannelProvider;
  text: string | null;
  knowledgeEvidence: Record<string, unknown> | null;
  createdAt: IsoDateTime;
}

export interface SuggestionList {
  suggestions: Suggestion[];
}

export interface SuggestionRecord {
  id: Id;
  conversationId?: Id;
  text?: string | null;
  suggestionStatus: SuggestionStatus;
  suggestionResolvedAt?: IsoDateTime | null;
  revision?: number;
  [key: string]: unknown;
}

/** The body itself is optional. */
export interface ApproveSuggestionRequest {
  idempotencyKey?: string;
}

export interface EditAndSendRequest {
  text: string;
  idempotencyKey?: string;
}

/** GET /conversations/{id}: `markRead=false` keeps the shared unreadCount (use POST /read instead). */
export interface ConversationDetailQuery {
  markRead?: 'false';
}

export interface EditAndSendResult {
  suggestion: { id: Id; status: SuggestionStatus; originalText: string | null };
  outboundMessage: { id: Id; text: string | null; deliveryStatus: DeliveryStatus };
}

// ------------------------------------------------------------------ agent trail + preview

/** LIVE: `GET /conversations/{id}/trail` and `POST /agent/preview`. */
export interface AgentDecisionSource {
  /** Only `knowledge_source` is returned today. */
  type: 'knowledge_source' | 'knowledge_chunk' | 'company_fact' | 'configuration';
  id: Id;
  title: string;
}

/**
 * LIVE. One item per reply or draft the agent produced, newest first. Read from what the runtime already
 * stores, so: a customer message the agent produced nothing for has no item (`skipped` is never returned),
 * and `intent`, `language`, `knowledgeState` and `responseClass` are null on drafts and on older replies.
 */
export interface AgentDecision {
  id: Id;
  /** The customer message the agent evaluated. */
  messageId: Id;
  /** The reply or draft it produced. */
  replyMessageId: Id;
  at: IsoDateTime;
  intent: string | null;
  language: CustomerLanguage | null;
  /** `escalated` = the agent flagged the conversation for a person; it still replied (see `replyMessageId`). */
  decision: AgentDecisionType;
  /** The attention reason for `escalated`; null otherwise. */
  reasonCode: AttentionReason | null;
  /** Server English; localise by `reasonCode`. */
  reasonText: string | null;
  knowledgeState: 'not_required' | 'used' | 'missing' | null;
  responseClass: 'grounded_answer' | 'missing_knowledge' | 'clarification' | 'conversational' | 'other' | null;
  /** For `drafted`; null otherwise. */
  draftStatus: SuggestionStatus | null;
  sources: AgentDecisionSource[];
  confidence: number | null;
  policyFlags: string[];
  /** Not recorded per decision: always null. */
  model: null;
}

/** LIVE. `GET /conversations/{id}/trail?limit=1..100&cursor=`; default limit 30. */
export type AgentTrailResponse = CursorPage<AgentDecision>;

/** LIVE. `POST /agent/preview`, owners and admins (`sales_operator.configuration.manage`). No other field is accepted. */
export interface AgentPreviewRequest {
  message: string;
}

/**
 * LIVE. The answer comes from approved knowledge only. Nothing is sent, queued or stored, and no conversation,
 * lead or customer is read or changed. A real conversation's greeting and disclosure are not applied.
 */
export interface AgentPreviewResponse {
  reply: string | null;
  decision: 'replied' | 'escalated';
  /** The agent would flag the conversation for a person (it still replies). */
  escalate: boolean;
  reasonCode: AttentionReason | 'customer_opted_out' | null;
  reasonText: string | null;
  language: CustomerLanguage;
  intent: string;
  /** Not computed in a preview: always null. */
  confidence: null;
  sources: AgentDecisionSource[];
  /** Always false: preview never sends. */
  wouldSend: false;
}

// ------------------------------------------------------------------ agent setup

/**
 * LIVE. Base `/sales-operator/agent-setup`. Details: docs/agent-setup/audit-and-plan.md, section 10.
 * Reading needs `knowledge.read` (every role); `PATCH /behaviour` and `POST /test` need `knowledge.manage`
 * (owner, admin).
 */
export type AgentSetupLanguage = 'en' | 'ru' | 'uz-Latn' | 'uz-Cyrl';
export type UzbekScript = 'uz-Latn' | 'uz-Cyrl';
export type TonePreset = 'friendly' | 'professional' | 'short';
export type AgentSetupWeekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
/** `HH:MM`, 24-hour. Up to 3 intervals a day, in order, not overlapping. An empty day is closed. */
export type BusinessHours = Record<AgentSetupWeekday, Array<{ from: string; to: string }>>;

/** `automatic`: the Uzbek scripts filled in by transliteration. Show them as drafts the owner can correct. */
export type AgentSetupLocalized = Record<AgentSetupLanguage, string> & { automatic: UzbekScript[] };

/** LIVE. `GET /agent-setup/behaviour`. */
export interface AgentBehaviour {
  /**
   * A preset; `custom` when the tone is text with no preset (also when it was changed elsewhere:
   * `customInstructions` then shows the tone in use); null only while the tone is the built-in default.
   */
  tonePreset: TonePreset | 'custom' | null;
  customInstructions: string;
  /** For a character counter. */
  customInstructionsMaxLength: number;
  replyLanguages: Array<'uz' | 'ru' | 'en'>;
  timezone: string | null;
  /** null until hours are entered per weekday; `hoursNote` then holds the old free text. */
  businessHours: BusinessHours | null;
  hoursNote: string;
  /**
   * The hours text was changed outside this page after weekday hours were saved. `businessHours` is what was
   * entered here, `hoursNote` is the text the agent uses now. Saving `businessHours` again replaces it.
   */
  hoursChangedElsewhere: boolean;
  handoff: { complaintEscalation: boolean; maximumQuestionsBeforeHandoff: number };
  /**
   * "Let the customer know we'll get back to them". Off until the owner switches it on. With `enabled`, a
   * turn the agent flags sends this text INSTEAD of the agent's reply (the reply is kept as a pending draft):
   * once per conversation per 24 hours, in the customer's language and script, never in a chat a member has
   * taken over. Chinese uses the English text.
   * `texts` say the agent is checking and will answer; they never mention a person.
   * `personTexts` are sent instead when the customer asked for a person, and may mention a manager.
   */
  holdingMessage: { enabled: boolean; texts: Record<AgentSetupLanguage, string>; automatic: UzbekScript[]; personTexts: Record<AgentSetupLanguage, string>; personAutomatic: UzbekScript[] };
  /**
   * Before the agent flags a question it has no approved answer to. `askClarifyingQuestion`: one clarifying
   * question when the question names no product or service. `askForContact`: ask for a name and a phone when
   * the lead has neither. Both on unless switched off.
   */
  beforeFlagging: { askClarifyingQuestion: boolean; askForContact: boolean };
  /**
   * LIVE. Low-risk facts (name, address, hours, contacts, product and service names and descriptions,
   * languages) are approved without the owner when they come from the shop's own material with high
   * confidence and conflict with nothing. Money and policy facts are always proposed. Default on.
   */
  autoApproveLowRisk: boolean;
  /**
   * LIVE. The agent may learn from what the team wrote to customers (never from customers' messages), with
   * personal details removed; what it learns is proposed, never approved automatically. Default on.
   */
  learnFromTeamReplies: boolean;
  /**
   * One check-in to a customer who said they will buy and then went quiet: about 20 hours after their last
   * message, only inside the messaging window, never a second one. On unless switched off.
   */
  willBuyCheckIn: { enabled: boolean; texts: Record<AgentSetupLanguage, string>; automatic: UzbekScript[] };
  templates: { greeting: AgentSetupLocalized; disclosure: AgentSetupLocalized; outOfHours: AgentSetupLocalized };
  revision: number;
}

/**
 * LIVE. Added as `followUp` to the answer of every call that approves knowledge
 * (`POST /knowledge/{id}/approve`, `POST /company-knowledge/facts/{id}/approve`,
 * `PATCH /company-knowledge/facts/{id}`, `POST /company-knowledge/facts/approve-many`): what happened to the
 * customers who were waiting for an answer. Conversation ids.
 */
export interface WaitingCustomersFollowUp {
  checked: number;
  sent: number;
  /** The agent sent the answer; the flag is closed. */
  answered: string[];
  /** Instagram or Messenger, over 24 hours since the customer last wrote: nothing could be sent; the flag stays open. */
  outsideWindow: string[];
  /** The approved knowledge does not answer the question, or automated replies are off. */
  stillWaiting: string[];
  /** Waiting conversations beyond the 25 checked in this call. The Sales worker checks them. */
  notChecked: number;
  /** The background job checking the rest; null when this call covered everyone. */
  jobId: string | null;
}

/**
 * LIVE event `knowledge.follow_up.progress` (needs `knowledge.read`): sent after the first batch when a job
 * was left, and after every batch the worker runs. Counts so far for the whole job.
 */
export interface WaitingCustomersProgress {
  jobId: string;
  checked: number;
  answered: number;
  outsideWindow: number;
  stillWaiting: number;
  remaining: number;
  done: boolean;
}

/**
 * LIVE. `PATCH /agent-setup/behaviour`: any of these. Writing one Uzbek script updates the other only while
 * the other is automatic or a built-in default. Errors: 400, 409 CONFIGURATION_REVISION_CONFLICT,
 * 422 PERSONA_SETTING_INVALID.
 */
export interface AgentBehaviourPatch {
  /** `custom` and null both mean no preset. */
  tonePreset?: TonePreset | 'custom' | null;
  customInstructions?: string;
  replyLanguages?: Array<'uz' | 'ru' | 'en'>;
  timezone?: string;
  businessHours?: BusinessHours;
  hoursNote?: string;
  handoff?: { complaintEscalation?: boolean; maximumQuestionsBeforeHandoff?: number };
  /**
   * 422 PERSONA_SETTING_INVALID with `details.issues[]` `{ field, language, reason }`: a `texts` entry that
   * says a person will reply (`mentions_handover`), or any entry that says the agent is a person
   * (`claims_to_be_human`).
   */
  holdingMessage?: { enabled?: boolean; texts?: Partial<Record<AgentSetupLanguage, string>>; personTexts?: Partial<Record<AgentSetupLanguage, string>> };
  beforeFlagging?: { askClarifyingQuestion?: boolean; askForContact?: boolean };
  autoApproveLowRisk?: boolean;
  learnFromTeamReplies?: boolean;
  /** 422 PERSONA_SETTING_INVALID for a text that mentions a person or claims to be one. */
  willBuyCheckIn?: { enabled?: boolean; texts?: Partial<Record<AgentSetupLanguage, string>> };
  templates?: Partial<Record<'greeting' | 'disclosure' | 'outOfHours', Partial<Record<AgentSetupLanguage, string>>>>;
  expectedRevision?: number;
}

/** The four required steps, in the order they happen. */
export type AgentReadinessKey = 'channel_connected' | 'learning_done' | 'money_facts_confirmed' | 'tested';
/** Settings the agent works without. */
export type AgentReadinessOptionalKey = 'tone' | 'business_basics' | 'holding_message';

/**
 * LIVE. `GET /agent-setup/readiness`. Setup is light: four required steps, everything else optional.
 * `score` is the sum of the weights of the done required items (0–100); optional items never count.
 *
 * `detail` per item:
 *   channel_connected      { connected }
 *   learning_done          { sourcesRead, sourcesReading, state, progress }  automatic: show a bar, not a button.
 *                          state: not_started | learning | done | learning_more (done, and still reading more).
 *                          progress: 0–100.
 *   money_facts_confirmed  { toConfirm }  proposed facts with `risk: "money"`. Not done before anything is read.
 *   tested                 { sent, needed }
 */
export interface AgentReadiness {
  score: number;
  items: Array<{
    key: AgentReadinessKey;
    done: boolean;
    weight: number;
    /** Where to send the owner: connect_channel, add_source, confirm_money_facts, open_test. */
    action: string;
    required: true;
    detail: Record<string, number | string | boolean | null>;
  }>;
  /**
   * `done`: the owner changed it. `usingDefault`: the built-in tone, no business basics entered, or the
   * built-in holding message is in use, and the agent works with it. Show "Using default" / "Customised",
   * never a checkbox.
   */
  optional: Array<{ key: AgentReadinessOptionalKey; done: boolean; usingDefault: boolean; action: string }>;
  /**
   * Today's test messages (UTC day, shared by every test entry point), so the test chat can show
   * "37 of 50 left today" before the first message. Absent on a server older than 2026-10-12.
   */
  testChat?: { limit: number; used: number; remaining: number; resetsAt: string };
}

/**
 * LIVE. `POST /agent-setup/learn` `{}` -> 202. The agent learns by itself when a channel connects (its
 * Instagram profile and posts, and what the team already wrote to customers); this starts the same run by
 * hand. It runs in the background; readiness shows how far it got. `started: false`: a run is in progress.
 */
export interface AutoLearningStartResponse {
  started: boolean;
  state: {
    startedAt: IsoDateTime | null;
    finishedAt: IsoDateTime | null;
    steps: Partial<Record<'instagram' | 'teamReplies', 'pending' | 'running' | 'done' | 'skipped' | 'failed'>>;
  } | null;
}

export type KnowledgeDisplayGroup = 'products' | 'prices' | 'delivery' | 'payment' | 'returns' | 'hours_contacts' | 'policies' | 'other';

/** What the agent would do with the message. */
export type AgentTestDecision = 'replied' | 'clarifying_question' | 'flagged' | 'spam';
export type TestCustomerLanguage = 'auto' | 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'en';

/** LIVE. `POST /agent-setup/test`. */
export interface AgentSetupTestRequest {
  message: string;
  /** The test conversation to continue. Leave out to start one; an unknown or expired id starts one too. */
  sessionId?: string;
  /** The language the customer writes in; the reply is in it. Default `auto`: read from the message. */
  customerLanguage?: TestCustomerLanguage;
}

/**
 * LIVE. `POST /agent-setup/test`: a test conversation. The owner writes as a customer; the answer is what
 * the agent would send on a channel, from approved knowledge only. The last 20 turns are kept per session
 * for 24 hours after the last message, so follow-ups and the agent's one clarifying question work as in a
 * real chat. `DELETE /agent-setup/test/{sessionId}` forgets the conversation (204, also when it is already gone).
 *
 * Never sends, queues or stores a message; no conversation, lead or customer is read or changed.
 * 50 messages a day per workspace, shared with the other tests, then `429 TEST_CHAT_LIMIT_REACHED` with
 * `details { limit, used, resetsAt }`.
 *
 * Errors say why, with a message an owner can read (show `error.message`):
 *   409 NO_KNOWLEDGE_YET       nothing approved to answer from; not counted
 *   503 MODEL_NOT_CONFIGURED   no AI model is connected on this server; not counted; not retryable
 *   503 MODEL_UNAVAILABLE      the model did not answer; not counted; retryable
 *   429 TEST_CHAT_LIMIT_REACHED
 * A test the server could not run (any 5xx) is given back to the daily allowance.
 */
export interface AgentSetupTestResponse extends Omit<AgentPreviewResponse, 'decision'> {
  /** Send it back with the next message. */
  sessionId: string;
  /**
   * replied: the agent's answer. clarifying_question: the question named no product, and the agent asked
   * which one (once; the next message is read together with it). flagged: `reply` is what the customer gets
   * while the question waits (the holding message when it is on, otherwise the agent's own "I'll check").
   * spam: `reply` is null; the agent says nothing.
   */
  decision: AgentTestDecision;
  /** Why the team would be notified, or null. */
  wouldFlag: { reasonCode: AttentionReason; reasonText: string } | null;
  /** Approved facts the answer was written from. */
  factsUsed: Array<{ id: Id; text: string; category: KnowledgeDisplayGroup; sources: Array<{ id: Id | null; name: string }> }>;
  /** Passages of approved sources the answer drew on, per source. */
  passagesUsed: Array<{ sourceId: Id; sourceName: string; count: number }>;
  sourcesUsed: Array<{ id: Id; name: string }>;
  /** What a real reply like this would cost. Information only: a test is never charged. */
  wouldCharge: { credits: number; purpose: 'agent_reply'; basis: 'charged' | 'would_be' };
  /** Customer messages in this session so far, this one included. */
  turn: number;
  testsRemainingToday: number;
}

// ------------------------------------------------------------------ credits

/** LIVE (read-only). Details: docs/credits/audit-and-plan.md, section 13. */
export type CreditsMode = 'off' | 'audit' | 'enforce';
export type CreditWarningType = 'exhausted' | 'low_5' | 'forecast_3_days' | 'low_20';

export interface CreditWarning {
  type: CreditWarningType;
  severity: 'info' | 'urgent' | 'critical';
  /** `credits.warning.<type>`; localise by it. */
  messageKey: string;
}

/**
 * LIVE. `GET /credits`. Viewers receive only the first five fields. `warning` is null unless `mode` is
 * `enforce`; in `audit` the balance is 0 because nothing has been granted or charged.
 */
export interface CreditsOverview {
  balance: number;
  /** The current period's plan allowance. */
  allowance: number;
  billingPeriodEnd: IsoDateTime | null;
  warning: CreditWarning | null;
  mode: CreditsMode;
  /**
   * LIVE. The signed-in person is YDeck staff (an active admin). Show audit-mode figures to staff only:
   * to a workspace owner a would-be charge reads as a bill. Reading it writes no admin audit record.
   */
  viewerIsInternal: boolean;
  /** Held for model calls in progress. */
  reserved?: number;
  /** Spending order; a used-up allowance stays listed with `remaining: 0`. */
  buckets?: Array<{ kind: 'plan' | 'topup' | 'promo'; granted: number; remaining: number; expiresAt: IsoDateTime }>;
  /** null when nothing was spent in the last 7 days. */
  forecastDaysLeft?: number | null;
  settings?: {
    autoTopUp: { enabled: boolean; thresholdPercent: number; packCredits: number };
    dailyCap: number | null;
    /** Keyed by channel connection id. */
    channelDailyCaps: Record<Id, number>;
  };
}

/** LIVE. `GET /credits/usage`. `from` and `to` together or neither (default: last 30 days); at most 366 days. */
export interface CreditUsageQuery {
  from?: IsoDateTime;
  to?: IsoDateTime;
  groupBy?: 'day' | 'purpose' | 'channel';
  /** IANA; where a day starts for `groupBy=day`. Default UTC. */
  timezone?: string;
}

export interface CreditUsage {
  from: IsoDateTime;
  to: IsoDateTime;
  groupBy: 'day' | 'purpose' | 'channel';
  timezone: string;
  /** `would_be`: audit mode, nothing was charged. `charged`: enforce. Same shape. */
  basis: 'charged' | 'would_be';
  /** `key` is a `YYYY-MM-DD` day, a purpose, or a channel connection id (`none` for spend outside a channel). */
  series: Array<{ key: string; credits: number; count: number }>;
  /** `count` is actions (replies, questions). */
  totals: { credits: number; count: number; byPurpose: Record<string, { credits: number; count: number }> };
}

/** LIVE. `GET /credits/ledger?cursor=&limit=` (limit 1–100, default 50), newest first. Empty in audit mode. */
export interface CreditLedgerItem {
  id: Id;
  type: 'grant_plan' | 'purchase' | 'consume' | 'refund' | 'expire' | 'adjust';
  /** Positive for credits in, negative for spend. */
  amount: number;
  purpose: string | null;
  product: string | null;
  referenceType: string | null;
  referenceId: string | null;
  priceVersion: number | null;
  /** `system`, or the id of the person who caused it. */
  actor: string;
  reason: string | null;
  balanceAfter: number;
  createdAt: IsoDateTime;
}
export type CreditLedgerPage = CursorPage<CreditLedgerItem>;

/** LIVE. `GET /credits/prices` → `{ prices: CreditPrice[] }`, the price in force per purpose. */
export interface CreditPrice {
  purpose: string;
  product: string;
  credits: number;
  /** Charged instead of `credits` when one reply's model calls sum to `heavyInputTokenThreshold` input tokens. */
  heavyCredits: number | null;
  heavyInputTokenThreshold: number | null;
  version: number;
  effectiveFrom: IsoDateTime;
}

/** LIVE event `credits.updated` (needs `credits.read`). `credits.alert` is declared and not emitted yet. */
export interface CreditsUpdatedEvent {
  balance: number;
  reserved: number;
}

// ------------------------------------------------------------------ customers

export interface Customer {
  id: Id;
  displayName: string | null;
  username: string | null;
  organization: string | null;
  phone: string | null;
  email: string | null;
  tags: string[];
  interests: string[];
  notes: Array<Record<string, unknown>>;
  preferredLanguage: CustomerLanguage;
  consentStatus: 'unknown' | 'granted' | 'denied' | 'opted_out';
  blockedAt: IsoDateTime | null;
  summary: string | null;
  summaryUpdatedAt: IsoDateTime | null;
  externalIdentities: Array<Record<string, unknown>>;
  lead: Record<string, unknown> | null;
  lastInteraction: IsoDateTime | null;
  latestConversation: Record<string, unknown> | null;
  nextFollowUp: Record<string, unknown> | null;
  needsAttention: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface CustomerListResponse {
  customers: Customer[];
  page: CursorPageInfo;
}

export interface CustomerDetail extends Customer {
  conversations: Array<Record<string, unknown>>;
  leads: Array<Record<string, unknown>>;
  followUps: FollowUp[];
  activity: SalesActivityEntry[];
}

// ------------------------------------------------------------------ knowledge

/** Which column of an uploaded spreadsheet holds what: a 0-based column number, or null when there is none. */
export interface KnowledgeTableMapping {
  hasHeader: boolean;
  name: number | null;
  code: number | null;
  price: number | null;
  currency: number | null;
  unit: number | null;
  description: number | null;
}

/**
 * LIVE. On `GET /knowledge/{id}` for a `.csv` or `.xlsx` source. Facts are built from the rows in code, one per
 * row. `PUT /knowledge/{id}/table-mapping` with `{ mapping: KnowledgeTableMapping }` corrects the mapping and
 * rebuilds that source's facts; it answers with the source. 400 when a column does not exist, is used twice,
 * or neither `name` nor `code` is chosen.
 */
export interface KnowledgeTableView {
  columns: Array<{ index: number; header: string | null }>;
  /** The first five data rows. */
  sampleRows: string[][];
  rowCount: number;
  mapping: KnowledgeTableMapping;
  /** Who chose the mapping last. An owner's choice is never replaced by a proposal. */
  mappingBy: 'rules' | 'model' | 'owner';
}

export interface KnowledgeSource {
  id: Id;
  /** 'text' | 'qa' | 'file' for sources added through the API (see web-knowledge-guide.md §10). */
  sourceType: string;
  sourceFormat: string | null;
  state: KnowledgeSourceState;
  sourceVersion: number;
  contentHash: string | null;
  extractionStatus: KnowledgeExtractionStatus;
  approvalStatus: KnowledgeApprovalStatus;
  activeState: KnowledgeActiveState;
  title: string;
  file: { filename: string; mimeType: string | null; sizeBytes: number | null } | null;
  pageCount: number;
  chunkCount: number;
  embedding: { model: string | null; dimensions: number };
  companyExtraction: KnowledgeCompanyExtraction;
  processingError: { code: string; message: string } | null;
  approvedAt: IsoDateTime | null;
  processedAt: IsoDateTime | null;
  disabledAt: IsoDateTime | null;
  lastIndexedAt: IsoDateTime | null;
  createdAt: IsoDateTime | null;
  updatedAt: IsoDateTime | null;
  /** NEW. */
  updatedBy?: UserRef | null;
  /** GET by id only: `{ text }` for text, `{ entries }` for Q&A, null for files. */
  content?: { text: string } | { entries: KnowledgeQaEntry[] } | null;
  /** GET by id only. `origin`: 'pasted_text' | 'manual_qa' | 'upload' | 'website' | 'instagram' | … */
  provenance?: { origin?: string; [key: string]: unknown };
  /**
   * LIVE. Only on the answer to an upload or a create whose content is already a source: nothing was created,
   * this is the existing source. `POST /knowledge/upload` then answers 200, not 201.
   */
  duplicate?: true;
}

export interface KnowledgeSourceList {
  sources: KnowledgeSource[];
}

export type KnowledgeExtractionStatus = 'pending' | 'processing' | 'ready' | 'failed';
export type KnowledgeActiveState = 'active' | 'archived';

/** Recommended display status; rules in web-knowledge-guide.md §4. */
export type KnowledgeDisplayStatus = 'processing' | 'failed' | 'disabled' | 'rejected' | 'needs_review' | 'live';

export interface QaEntry {
  question: string;
  answer: string;
  language?: 'uz' | 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'en' | 'zh';
  section?: string;
}

export type KnowledgeQaEntry = QaEntry;

export interface KnowledgeSourceCreateRequest {
  sourceType:
    | 'file' | 'text' | 'qa' | 'pdf' | 'docx' | 'xlsx' | 'csv' | 'text_note' | 'faq'
    | 'product' | 'service' | 'pricing' | 'business_policy';
  title: string;
  fileId?: string;
  text?: string;
  entries?: QaEntry[];
  content?: unknown;
  provenance?: Record<string, unknown>;
}

export interface KnowledgeSourceUpdateRequest {
  title?: string;
  text?: string;
  entries?: QaEntry[];
  provenance?: Record<string, string | number | boolean | null>;
}

export interface KnowledgeSearchRequest {
  query: string;
  topK?: number;
}

export interface KnowledgeSearchResult {
  chunkId: Id;
  sourceId: Id;
  sourceTitle: string;
  text: string;
  /** 0–1. */
  score: number;
  method: 'semantic' | 'keyword';
  metadata: {
    pageNumber: number | null;
    section: string | null;
    question: string | null;
    sourceFormat: string;
    sourceType: 'file' | 'manual_text' | 'manual_qa' | 'website' | 'instagram';
  };
}

export interface KnowledgeSearchResponse {
  query: string;
  results: KnowledgeSearchResult[];
}

// ---- company knowledge (existing routes; see docs/api-audit/knowledge.md)

export type KnowledgeSourceState = 'processing' | 'ready' | 'needs_review' | 'disabled' | 'failed';
/** The API sets only 'pending_review' and 'approved'; 'draft' and 'rejected' can appear only on old data. */
export type KnowledgeApprovalStatus = 'draft' | 'pending_review' | 'approved' | 'rejected';

/** `KnowledgeSource.companyExtraction`: fact extraction from this source (needs the LLM). */
export interface KnowledgeCompanyExtraction {
  status: 'not_started' | 'processing' | 'ready' | 'failed';
  version: number;
  provider: string | null;
  model: string | null;
  factCount: number;
  completedAt: IsoDateTime | null;
  errorCode: CompanyKnowledgeExtractionErrorCode | null;
}
/** Why fact extraction failed; the language model being unreachable shows as COMPANY_KNOWLEDGE_EXTRACTION_FAILED. */
export type CompanyKnowledgeExtractionErrorCode =
  | 'COMPANY_KNOWLEDGE_EXTRACTION_FAILED' | 'COMPANY_KNOWLEDGE_MODEL_OUTPUT_INVALID' | (string & {});

/** POST /knowledge/upload — multipart/form-data. */
export interface KnowledgeUploadForm {
  /** PDF, DOCX or TXT, at most 10 MB. */
  file: Blob;
  title?: string;
}

export const COMPANY_KNOWLEDGE_CATEGORIES = [
  'company_name', 'industry', 'description', 'product', 'service', 'target_customer',
  'value_proposition', 'market', 'language', 'website', 'social_profile', 'contact',
  'integration', 'key_fact', 'faq_topic', 'non_offer', 'brand_voice', 'sales_instruction',
  'pricing', 'promotion',
] as const;
export type CompanyKnowledgeCategory = (typeof COMPANY_KNOWLEDGE_CATEGORIES)[number];
export type CompanyKnowledgeFactStatus = 'proposed' | 'approved' | 'rejected' | 'disabled';
export type CompanyKnowledgeSourceType =
  | 'business_profile' | 'manual_text' | 'manual_qa' | 'file' | 'website' | 'instagram' | 'conversation';

export interface CompanyKnowledgeFact {
  id: Id;
  sourceId: Id | null;
  sourceType: CompanyKnowledgeSourceType;
  category: CompanyKnowledgeCategory;
  key: string;
  value: string;
  evidence: {
    excerpt: string;
    reference: string | null;
    pageNumber: number | null;
    section: string | null;
    sourceUrl: string | null;
    publishedAt: IsoDateTime | null;
  };
  confidence: number;
  status: CompanyKnowledgeFactStatus;
  authorityLevel: number;
  timeSensitive: boolean;
  validFrom: IsoDateTime | null;
  validUntil: IsoDateTime | null;
  manuallyEdited: boolean;
  /** NEW (interview). null for facts outside the nine topics (company name, industry…). */
  topic: InterviewTopic | null;
  /** NEW (interview). Prices, delivery area, returns and guarantees: never bulk-approved. */
  sensitive: boolean;
  /**
   * LIVE. `money`: prices, discounts, delivery costs and terms, payment methods and transfer details,
   * returns and warranty, stock promises, and anything with an amount in it. Always confirmed by the owner:
   * show these first, with Confirm / Edit / Reject. `low`: may be approved automatically. `other`: proposed.
   */
  risk: 'money' | 'low' | 'other';
  /**
   * LIVE. Who approved it. `auto`: the low-risk rule; show an "Auto" label and Undo
   * (`POST /company-knowledge/facts/{id}/undo-auto-approval` `{}`: back to proposed, and never approved
   * automatically again). null while not approved, and on facts approved before this was recorded.
   */
  approvedBy: 'auto' | 'person' | null;
  /** LIVE. With `approvedBy: "auto"`: the rule, as `low_risk:<category>`. */
  autoApprovalRule: string | null;
  extractedAt: IsoDateTime;
  approvedAt: IsoDateTime | null;
  updatedAt: IsoDateTime | null;
}

/** GET /company-knowledge/facts?status=&category= */
export interface CompanyKnowledgeFactsQuery {
  status?: CompanyKnowledgeFactStatus;
  category?: CompanyKnowledgeCategory;
}
export interface CompanyKnowledgeFactList {
  facts: CompanyKnowledgeFact[];
}

/** PATCH /company-knowledge/facts/{factId} — at least one of key, value, timeSensitive, validFrom, validUntil. */
export interface CompanyKnowledgeFactEditRequest {
  key?: string;
  value?: string;
  timeSensitive?: boolean;
  validFrom?: IsoDateTime | null;
  validUntil?: IsoDateTime | null;
  sourceRecommendationId?: string;
}

/** POST /company-knowledge/facts/{factId}/approve | /reject | /disable — body optional. */
export interface CompanyKnowledgeFactActionRequest {
  sourceRecommendationId?: string;
}

export type CompanyKnowledgeConflictType = 'value_mismatch' | 'authority_protected' | 'time_sensitive';
export type CompanyKnowledgeConflictStatus = 'open' | 'resolved' | 'dismissed';
export type CompanyKnowledgeConflictResolution = 'accepted_incoming' | 'kept_existing' | 'dismissed';

export interface CompanyKnowledgeConflict {
  id: Id;
  incomingFactId: Id;
  conflictingFactId: Id;
  category: CompanyKnowledgeCategory;
  key: string;
  conflictType: CompanyKnowledgeConflictType;
  status: CompanyKnowledgeConflictStatus;
  resolution: CompanyKnowledgeConflictResolution | null;
  createdAt: IsoDateTime | null;
}
export interface CompanyKnowledgeConflictList {
  conflicts: CompanyKnowledgeConflict[];
}

/** GET /company-knowledge/health, and `health` / `core.completeness` elsewhere. */
export type CompanyKnowledgeCoverageKey =
  | 'companyIdentity' | 'description' | 'productsAndServices' | 'targetCustomers'
  | 'valuePropositions' | 'contactInformation' | 'faqDetailKnowledge';

export interface CompanyKnowledgeHealth {
  /** 0–100. */
  score: number;
  missing: CompanyKnowledgeCoverageKey[];
  approvedFactCount: number;
  sourceCount: number;
}

/** GET /company-knowledge/core — compiled from approved facts only. */
export interface CompanyCore {
  companyName: string | null;
  industry: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  productsAndServices: string[];
  targetCustomers: string[];
  valuePropositions: string[];
  supportedMarkets: string[];
  supportedLanguages: string[];
  website: string | null;
  socialProfiles: string[];
  contactInformation: string[];
  integrations: string[];
  keyFacts: string[];
  frequentlyAskedTopics: string[];
  thingsWeDoNotOffer: string[];
  brandVoice: string | null;
  salesInstructions: string | null;
  completeness: CompanyKnowledgeHealth;
  snapshotVersion: number;
  updatedAt: IsoDateTime | null;
}

/** GET /company-knowledge/summary */
export interface CompanyKnowledgeSummary {
  core: CompanyCore;
  health: CompanyKnowledgeHealth;
  proposedFactCount: number;
  conflictCount: number;
  extractionFailures: number;
}

/** POST /company-knowledge/ingest/manual */
export interface CompanyKnowledgeManualRequest {
  title?: string;
  text: string;
}
export interface CompanyKnowledgeSourceResponse {
  source: KnowledgeSource;
}

/** POST /company-knowledge/imports/website */
export interface CompanyWebsiteImportRequest {
  url: string;
  /** 1–8. */
  pageLimit?: number;
}
export interface CompanyWebsiteImportResponse {
  source: KnowledgeSource;
  pageCount: number;
}

/** POST /company-knowledge/imports/instagram */
export interface CompanyInstagramImportRequest {
  connectionId: Id;
  /** 1–100. */
  limit?: number;
}
export interface CompanyInstagramImportResponse {
  source: KnowledgeSource;
  postCount: number;
}

/** POST /company-knowledge/rebuild */
export interface CompanyKnowledgeRebuildRequest {
  sourceIds?: Id[];
}
/**
 * 200 when at least one source was extracted (or nothing needed extracting); failed sources carry `errorCode`.
 * When the language model is unavailable for every source that needed extraction: 503
 * COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE (retryable); the core is still recompiled.
 */
export interface CompanyKnowledgeRebuildResponse {
  core: CompanyCore;
  sources: Array<{ sourceId: Id; skipped: boolean; candidateFactCount: number; conflictCount: number; errorCode?: CompanyKnowledgeExtractionErrorCode }>;
}

/** GET /runtime/readiness */
export type SalesReadinessCode = 'PACKAGE_DISABLED' | 'CONFIGURATION_REQUIRED' | 'CHANNEL_REQUIRED' | 'KNOWLEDGE_REQUIRED';
export interface SalesReadinessIssue {
  code: SalesReadinessCode;
  blocking: true;
  message: string;
}

export interface SalesRuntimeReadiness {
  ready: boolean;
  issues: SalesReadinessIssue[];
  blocking: SalesReadinessIssue[];
  /** Always empty today. */
  warnings: SalesReadinessIssue[];
  checks: { packageEnabled: boolean; configuration: boolean; activeChannels: number; approvedKnowledge: number };
}

/** POST /company-knowledge/test — dry run; never sends, creates leads or touches conversations. */
export interface CompanyKnowledgeTestRequest {
  question: string;
}
export interface CompanyKnowledgeReference {
  sourceId: Id | null;
  sourceName: string;
  sourceType: CompanyKnowledgeSourceType;
  page: number | null;
}
export interface CompanyKnowledgeTestResponse {
  answer: string;
  references: CompanyKnowledgeReference[];
}

/** Socket.IO at the API origin, path `/realtime`, `auth: { token }`. Event: 'company-knowledge-test:invoke'. */
export interface CompanyKnowledgeTestInvocation {
  requestId?: string;
  workspaceId: Id;
  question: string;
  /** At most 12 messages, 12,000 characters in total. */
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}
export type CompanyKnowledgeTestAck =
  | { ok: true; requestId: string }
  | { ok: false; requestId: string; error: { code: CompanyKnowledgeTestSocketErrorCode; message: string } };
export type CompanyKnowledgeTestProgress =
  | { phase: 'retrieving_knowledge' }
  | { phase: 'generating_answer'; retrievedSourceCount: number; retrievedFactCount: number };
export type CompanyKnowledgeTestSocketErrorCode =
  | 'INVALID_REQUEST' | 'DUPLICATE_REQUEST' | 'TOO_MANY_ACTIVE_REQUESTS' | 'RATE_LIMITED'
  | 'FORBIDDEN' | 'AGENT_LICENSE_REQUIRED' | 'SALES_OPERATOR_NOT_INSTALLED' | 'COMPANY_KNOWLEDGE_TEST_UNAVAILABLE'
  | (string & {});

/** Emit 'company-knowledge-test:cancel' with this payload. */
export interface CompanyKnowledgeTestCancelRequest {
  requestId: string;
}
export type CompanyKnowledgeTestCancelAck = { ok: true; requestId: string } | { ok: false; requestId?: string };

/** Error codes the knowledge routes can return (web-knowledge-guide.md §16). */
export type KnowledgeErrorCode =
  | 'BAD_REQUEST' | 'AUTH_REQUIRED' | 'FORBIDDEN' | 'AGENT_LICENSE_REQUIRED' | 'SALES_OPERATOR_NOT_INSTALLED'
  | 'KNOWLEDGE_SOURCE_NOT_FOUND' | 'KNOWLEDGE_CONTENT_INVALID' | 'KNOWLEDGE_FILE_INVALID' | 'KNOWLEDGE_FILE_UNSUPPORTED'
  | 'KNOWLEDGE_PROCESSING_FAILED' | 'KNOWLEDGE_NOT_APPROVED' | 'KNOWLEDGE_SOURCE_STATE_INVALID'
  | 'COMPANY_KNOWLEDGE_FACT_NOT_FOUND' | 'COMPANY_KNOWLEDGE_FACT_INVALID' | 'COMPANY_KNOWLEDGE_TEST_UNAVAILABLE'
  | 'COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE'
  | 'COMPANY_WEBSITE_IMPORT_INVALID' | 'COMPANY_WEBSITE_IMPORT_FAILED'
  /** 409 (not retryable): no captions or no media access. 503 (retryable): Instagram could not be reached. */
  | 'INSTAGRAM_KNOWLEDGE_UNAVAILABLE'
  | 'INSTAGRAM_NOT_CONNECTED' | 'INSTAGRAM_TOKEN_EXPIRED' | 'INSTAGRAM_TOKEN_INVALID'
  | 'INSTAGRAM_PERMISSION_MISSING' | 'INTERNAL';

/** Event: 'company-knowledge-test:event'. Cancel with 'company-knowledge-test:cancel' { requestId }. */
export type CompanyKnowledgeTestSocketEvent =
  | { requestId: string; type: 'started'; executionMode: 'company_knowledge_test' }
  | { requestId: string; type: 'status'; progress: CompanyKnowledgeTestProgress }
  | { requestId: string; type: 'delta'; text: string }
  | { requestId: string; type: 'completed'; result: CompanyKnowledgeTestResponse }
  | { requestId: string; type: 'canceled' }
  | { requestId: string; type: 'error'; error: { code: CompanyKnowledgeTestSocketErrorCode; message: string; retryable: boolean } };

// ------------------------------------------------------------------ knowledge interview (knowledge.md §9; built, not deployed)

/** prices, delivery_area and returns_guarantee are sensitive: never bulk-approved. */
export type InterviewTopic =
  | 'products_services' | 'prices' | 'delivery_area' | 'payment' | 'returns_guarantee'
  | 'hours' | 'contacts' | 'booking' | 'faqs';
export type InterviewLanguage = 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'en';

export interface InterviewSession {
  id: Id;
  status: 'active' | 'finished';
  businessType: string | null;
  language: InterviewLanguage;
  topics: InterviewTopic[];
  progress: { answered: number; skipped: number; pending: number };
  startedAt: IsoDateTime;
  finishedAt: IsoDateTime | null;
  revision: number;
}

export type InterviewQuestionKind = 'topic' | 'follow_up' | 'conflict' | 'customer_question';

export interface InterviewQuestion {
  id: Id;
  /** null for customer questions queued outside a session. */
  sessionId: Id | null;
  kind: InterviewQuestionKind;
  topic: InterviewTopic;
  /** In the session language; customer questions have contact details removed. */
  text: string;
  status: 'pending' | 'answered' | 'skipped' | 'superseded';
  parentQuestionId: Id | null;
  conflictId: Id | null;
  conflictOptions?: {
    existing: { factId: Id; value: string; sourceType: string };
    incoming: { factId: Id; value: string; sourceType: string };
  } | null;
  customerMessageId?: Id | null;
  /** Customer questions: how many customers asked the same thing (near-duplicates are merged). */
  askedCount: number;
  answer: {
    type: 'text' | 'file' | 'url' | 'skip' | 'conflict_choice';
    text?: string | null;
    sourceId?: Id | null;
    url?: string | null;
    choice?: 'keep_existing' | 'accept_incoming' | null;
    answeredByUserId: Id;
    answeredAt: IsoDateTime;
  } | null;
  createdAt: IsoDateTime;
}

/** POST …/knowledge-interview/questions/{id}/answer. Files go to …/answer-file (multipart, field `file`). */
export type InterviewAnswerRequest =
  | { text: string; idempotencyKey?: string }
  | { url: string; idempotencyKey?: string }
  | { skip: true }
  /** Conflict questions only; `text` gives a new value when the choice is `neither`. */
  | { choice: 'keep_existing' | 'accept_incoming' | 'neither'; text?: string };

/** A Company Knowledge fact as the interview shows it. `proposed` is displayed as "draft". */
export interface InterviewFact {
  id: Id;
  topic: InterviewTopic;
  category?: CompanyKnowledgeCategory;
  key?: string;
  text: string;
  status: CompanyKnowledgeFactStatus;
  sensitive: boolean;
  source: {
    type: 'interview_answer' | 'file' | 'website' | 'manual_text' | 'manual_qa' | 'instagram' | 'business_profile' | 'conversation';
    /** Interview question id, or knowledge source id. */
    id: Id | null;
    url?: string | null;
  };
}

export interface InterviewAnswerResult {
  question: InterviewQuestion;
  /** Follow-up and conflict questions this answer created; asked next. */
  followUps: InterviewQuestion[];
  /** Draft facts extracted from the answer. */
  facts: InterviewFact[];
  source: KnowledgeSource | null;
}

export interface InterviewSummary {
  topics: Array<{ topic: InterviewTopic; approvedCount: number; draftCount: number; facts: InterviewFact[] }>;
  /** Topics with no approved or draft facts. */
  missingTopics: InterviewTopic[];
  pendingQuestions: Partial<Record<InterviewQuestionKind, number>>;
}

/** GET …/knowledge-interview */
export interface KnowledgeInterviewState {
  session: InterviewSession | null;
  summary: InterviewSummary;
}

/** GET …/knowledge-interview/sessions/{id}/next */
export interface InterviewNextResponse {
  question: InterviewQuestion | null;
  session: InterviewSession;
}

/** POST …/company-knowledge/facts/approve-many */
export interface ApproveFactsRequest { factIds: Id[] }
export interface ApproveFactsResult {
  approved: Id[];
  skipped: Array<{ factId: Id; reason: 'sensitive' | 'not_found' | 'not_proposed' }>;
}

// ------------------------------------------------------------------ leads

export interface Lead {
  id: Id;
  conversationId: Id;
  customerIdentityId: Id;
  customerProfileId: Id | null;
  provider: ChannelProvider;
  connectionId: Id;
  status: LeadStatus;
  /** NEW. Not built: the stage mapping (open question Q4) is not approved. */
  stage?: ConsoleLeadStage;
  priority: Priority;
  /**
   * One line for the salesperson. Written by a person (PATCH), or by the agent while an attention flag is open.
   * The agent never replaces a person's line, and removes its own when the flag closes.
   */
  nextAction: string | null;
  /** LIVE. Set for the agent's lines so the web can localise them; null for a person's line. */
  nextActionCode: LeadNextActionCode | null;
  /** LIVE. Who wrote `nextAction`; null when it is empty, or was typed before this field existed. */
  nextActionSetBy: 'agent' | 'person' | null;
  /** LIVE. The member, when `nextActionSetBy` is `person`. */
  nextActionSetByUserId: Id | null;
  /** LIVE. */
  nextActionSetAt: IsoDateTime | null;
  score: number;
  scoreExplanations: unknown[];
  /** Absent on leads the agent extracted nothing for; never assume `{}`. */
  fields?: Record<string, string | number | boolean | null>;
  assignedManagerId: Id | null;
  qualifiedAt: IsoDateTime | null;
  convertedAt: IsoDateTime | null;
  lostAt: IsoDateTime | null;
  /**
   * LIVE. Why the lead was lost when the agent marked it from the customer's own words:
   * `bought_elsewhere`, `no_longer_needed` or `not_stated`. null for a stage a person chose.
   */
  lostReason: string | null;
  lostReasonSetBy: 'agent' | 'person' | null;
  /** LIVE. Set by the agent. `ready_to_buy`: the customer said they will order; show a "Ready to buy" badge. */
  tags: string[];
  /** LIVE. Set when a person chose the stage; the agent never changes a stage a person set. */
  statusSetByUserId: Id | null;
  /** LIVE. */
  statusSetAt: IsoDateTime | null;
  /**
   * LIVE. Entered by a member, or read by the agent from an amount and currency the customer stated
   * (never estimated, never taken from the business's prices). null until then.
   */
  value: Money | null;
  /** LIVE. Entered by a member, or the customer's own words for the product or service they want. */
  interest: string | null;
  /** LIVE. Entered by a member, or the city the customer wrote, as they wrote it. */
  city: string | null;
  /**
   * LIVE on list rows and PATCH responses. Who wrote each field: null while it is empty (or for a value entered
   * before 2026-10-06). The agent never replaces a person's value; PATCH with null hands the field back.
   */
  valueSetBy?: 'agent' | 'person' | null;
  /** LIVE. */
  interestSetBy?: 'agent' | 'person' | null;
  /** LIVE. */
  citySetBy?: 'agent' | 'person' | null;
  /** LIVE on list rows (`GET /leads`, every sort). Not on the lead inside `LeadDetail` (use `LeadDetail.customer`). */
  customer?: { displayName: string | null; username: string | null };
  /** LIVE on list rows. The member in `assignedManagerId`, with a name for the Owner column. */
  assignee?: UserRef | null;
  /** LIVE on list rows. The conversation's last message (`Conversation.lastMessageAt`). */
  lastActivityAt?: IsoDateTime | null;
  /**
   * LIVE on list rows. The same as `Conversation.waitingSince`: set only while the conversation waits for a
   * person (an open attention flag). Null on most leads; use `lastActivityAt` for "untouched since".
   */
  waitingSince?: IsoDateTime | null;
  revision: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/**
 * LIVE. The agent's `nextAction` lines (server English in `nextAction`):
 * customer_asked_for_person → "Customer asked for a person"; customer_complained → "Customer is unhappy: reply
 * personally"; answer_customer_question → `Answer the customer's question: "<their question, one line>"`.
 */
export type LeadNextActionCode = 'customer_asked_for_person' | 'customer_complained' | 'answer_customer_question';

export type LeadSort = 'priority' | 'recent_activity' | 'created_at' | 'stage' | 'follow_up';

export interface LeadListQuery {
  /** LIVE. As on `GET /conversations`: the start of a word in the customer's name or username, 2+ characters. */
  q?: string;
  /** NEW. Mutually exclusive with status. */
  stage?: ConsoleLeadStage;
  status?: LeadStatus;
  provider?: ChannelProvider;
  /** LIVE: `me`, `none` (no owner) or a member id. */
  managerId?: 'me' | 'none' | Id;
  intent?: string;
  customerId?: Id;
  needsAttention?: boolean;
  hasFollowUp?: boolean;
  from?: IsoDateTime;
  to?: IsoDateTime;
  sort?: LeadSort;
  direction?: 'asc' | 'desc';
  cursor?: string;
  limit?: number;
}

/**
 * LIVE. `GET /leads/export.csv` (owners and admins, `sales_operator.analytics.export`): the `GET /leads` filters
 * without sort, cursor or limit. UTF-8 with a byte-order mark, newest first, at most 50 000 rows. Columns: id,
 * createdAt, updatedAt, status, customerName, customerHandle, provider, score, priority, valueAmount,
 * valueCurrency, interest, city, assigneeEmail, nextAction, conversationId.
 */
export type LeadExportQuery = Pick<LeadListQuery, 'q' | 'status' | 'provider' | 'managerId' | 'intent' | 'customerId' | 'needsAttention' | 'hasFollowUp' | 'from' | 'to'>;

/**
 * LIVE. `GET /analytics`: a named `period` (default `today`) in `timezone` (IANA, default `UTC`), or an exact
 * `from` and `to` together.
 */
export interface SalesAnalyticsQuery {
  period?: OverviewPeriodKey;
  timezone?: string;
  from?: IsoDateTime;
  to?: IsoDateTime;
  provider?: ChannelProvider;
  connectionId?: Id;
}

export interface LeadListResponse {
  leads: Lead[];
  page: CursorPageInfo;
}

export interface LeadNote {
  id: Id;
  leadId: Id;
  text: string;
  author: UserRef;
  createdAt: IsoDateTime;
}

export interface LeadDetail {
  lead: Lead;
  customer: { id: Id; displayName: string | null; organization: string | null; tags: string[]; interests: string[] } | null;
  source: { provider: ChannelProvider; connectionId: Id };
  qualification: { score: number; reasons: unknown[] };
  conversation: { id: Id; status: ConversationStatus; intent: string | null; lastMessageAt: IsoDateTime | null } | null;
  followUps: FollowUp[];
  activity: SalesActivityEntry[];
  /** NEW. */
  notes?: LeadNote[];
}

export interface LeadUpdateRequest {
  status?: LeadStatus;
  /** NEW. Send status or stage, not both. */
  stage?: ConsoleLeadStage;
  assignedManagerId?: Id | null;
  priority?: Priority;
  nextAction?: string | null;
  fields?: Record<string, string | number | boolean | null>;
  /** LIVE. null clears it. `currency` is an ISO 4217 code in capitals. */
  value?: Money | null;
  /** LIVE. 1–240 characters, or null to clear. */
  interest?: string | null;
  /** LIVE. 1–120 characters, or null to clear. */
  city?: string | null;
  /** LIVE. */
  expectedRevision?: number;
}

export type FollowUpPage = CursorPage<FollowUp>;

// ------------------------------------------------------------------ activity

export interface SalesActivityPage {
  activity: SalesActivityEntry[];
  page: CursorPageInfo;
}

/** NEW workspace-wide activity entry. */
export interface ActivityEvent {
  id: Id;
  at: IsoDateTime;
  actorType: ActorType;
  actor: UserRef | null;
  action: string;
  target: { type: string; id: Id; label: string | null } | null;
  details: Record<string, unknown>;
}

export type ActivityPage = CursorPage<ActivityEvent>;

export interface ActivityQuery {
  actorType?: ActorType;
  action?: string;
  from?: IsoDateTime;
  to?: IsoDateTime;
  cursor?: string;
  limit?: number;
}

// ------------------------------------------------------------------ workspace

export interface SetupState {
  account: { emailVerified: boolean; passwordSet: boolean };
  salesAgent: {
    installed: boolean;
    entitled: boolean;
    runtimeStatus: RuntimeState | null;
    ready: boolean;
    approvedKnowledgeSources: number;
    configurationCompleted: boolean;
  };
  channels: { connected: number; active: number; needingAttention: number; limit: number | null };
  devices: { active: number; groups: number; groupsWithDuplicates: number };
  members: { count: number; limit: number | null; pendingInvitations: number };
}

export interface PermissionsMatrix {
  roles: Array<{ role: WorkspaceRole; permissions: WorkspacePermission[] }>;
  caller: { role: WorkspaceRole; permissions: WorkspacePermission[] };
}

export type MembershipStatus = 'active' | 'invited' | 'removed';

export interface WorkspaceMember {
  id: Id;
  workspaceId: Id;
  role: WorkspaceRole;
  status: MembershipStatus;
  joinedAt: IsoDateTime | null;
  user: { id: Id; email: string; displayName: string | null; avatarUrl: string | null };
}

/** Raw member document returned by PATCH /members/{userId}. */
export interface WorkspaceMemberRecord {
  id: Id;
  workspaceId: Id;
  userId: Id;
  role: WorkspaceRole;
  status: MembershipStatus;
  joinedAt?: IsoDateTime | null;
  acceptedAt?: IsoDateTime | null;
  [key: string]: unknown;
}

/** GET /members returns a bare array. */
export type WorkspaceMemberList = WorkspaceMember[];

export interface MemberRoleUpdateRequest {
  role: AssignableRole;
}

export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export interface Invitation {
  id: Id;
  workspaceId: Id;
  email: string;
  role: AssignableRole;
  status: InvitationStatus;
  invitedBy: UserRef;
  createdAt: IsoDateTime;
  expiresAt: IsoDateTime;
  lastSentAt: IsoDateTime;
  sendCount: number;
  acceptedAt: IsoDateTime | null;
}

export interface InvitationCreateRequest {
  email: string;
  role: AssignableRole;
}

export type InvitationList = CursorPage<Invitation>;

export interface InvitationAcceptRequest {
  token: string;
}

export interface InvitationAcceptResponse {
  workspaceId: Id;
  member: WorkspaceMember;
}

// ------------------------------------------------------------------ realtime (Socket.IO /realtime)
//
// Live updates use the existing Socket.IO connection at the API origin, path `/realtime`, auth { token }.
//   emit workspace:subscribe   WorkspaceSubscribeRequest  -> ack WorkspaceSubscribeAck
//   emit workspace:unsubscribe { workspaceId }            -> ack { ok: true }
//   on   workspace:event       WorkspaceEvent
//   on   workspace:control     WorkspaceControl
// Events carry ids and state only (never message text or customer details): refetch over REST.

export type RealtimeEventType =
  | 'conversation.created'
  | 'conversation.updated'
  | 'message.created'
  | 'message.updated'
  | 'draft.created'
  /** No longer emitted (Stage 1): watch `attention` on conversation events. Kept so old handlers type-check. */
  | 'handoff.requested'
  | 'channel.updated'
  | 'lead.updated'
  | 'credits.updated'
  | 'credits.alert'
  | 'knowledge.follow_up.progress'
  | 'knowledge.source.updated'
  | 'knowledge.fact.proposed';

export interface WorkspaceSubscribeRequest {
  workspaceId: Id;
  /** The highest `seq` processed (from events or the last `ready`/`reset`). Omit on first subscribe after loading lists. */
  cursor?: number;
}

export type WorkspaceSubscribeAck =
  | { ok: true; workspaceId: Id; seq: number; outcome: 'ready' | 'reset' }
  | { ok: false; error: { code: 'AUTH_REQUIRED' | 'INVALID_REQUEST' | 'FORBIDDEN' | 'TOO_MANY_SUBSCRIPTIONS' | 'SUBSCRIBE_FAILED' } };

/**
 * ready: replay is complete (or there was no cursor); events follow live.
 * reset: the cursor is ahead, older than the 7-day retention, or more than 500 events behind: refetch lists.
 * reauth: the session ended (checked every 5 minutes); the socket is then disconnected. Refresh the token and reconnect.
 * forbidden: the user is no longer a member; the subscription ended. Leave the workspace.
 */
export type WorkspaceControl =
  | { type: 'ready' | 'reset'; workspaceId: Id; seq: number }
  | { type: 'reauth' | 'forbidden'; workspaceId: Id };

interface RealtimeEventBase<TType extends RealtimeEventType, TData> {
  /** Stable event id: de-duplicate by it. */
  id: Id;
  /** Per-workspace, increasing. Events reach a subscriber in seq order; gaps are normal (events for others). */
  seq: number;
  type: TType;
  workspaceId: Id;
  at: IsoDateTime;
  data: TData;
}

interface ConversationEventData {
  conversationId: Id;
  revision: number;
  status: ConversationStatus;
  state: ConsoleConversationState;
  waitingSince: IsoDateTime | null;
  manualTakeoverActive: boolean;
  assignedManagerId: Id | null;
  provider: ChannelProvider;
  connectionId: Id;
  lastMessageAt: IsoDateTime | null;
  unreadCount: number;
  /** Stage 1. The latest flag without the question text; null if there never was one. */
  attention: { open: boolean; reason: AttentionReason; priority: AttentionPriority; createdAt: IsoDateTime; resolvedAt: IsoDateTime | null; resolvedBy: Attention['resolvedBy'] } | null;
  detectedIntent?: string | null;
  detectedLanguage?: CustomerLanguage;
}

export type ConversationCreatedEvent = RealtimeEventBase<'conversation.created', ConversationEventData>;

/** Either a state change (everyone with conversation access) or the caller's own read position (only their sockets). */
export type ConversationUpdatedEvent =
  | RealtimeEventBase<'conversation.updated', ConversationEventData>
  | RealtimeEventBase<'conversation.updated', { conversationId: Id; readUpTo: { messageId: Id | null; at: IsoDateTime }; unreadForCaller: number }>;

interface MessageEventData {
  conversationId: Id;
  messageId: Id;
  direction: MessageDirection | null;
  actor: MessageActor;
  kind: MessageKind;
  deliveryStatus: DeliveryStatus;
  suggestionStatus: SuggestionStatus | null;
  safeErrorCode: string | null;
  providerOccurredAt: IsoDateTime | null;
  sentAt: IsoDateTime | null;
  hasAttachments: boolean;
  authorUserId: Id | null;
}

export type MessageCreatedEvent = RealtimeEventBase<'message.created', MessageEventData>;
/** Delivery result (sent, failed, restricted, re-queued) or a draft approved/rejected (suggestionStatus). */
export type MessageUpdatedEvent = RealtimeEventBase<'message.updated', MessageEventData>;

export type DraftCreatedEvent = RealtimeEventBase<'draft.created', {
  conversationId: Id;
  draftId: Id;
  respondingToMessageId: Id | null;
}>;

/** @deprecated Not emitted since Stage 1. */
export type HandoffRequestedEvent = RealtimeEventBase<'handoff.requested', {
  conversationId: Id;
  handoffId: Id;
  reasonCode: 'customer_requested_human' | 'complaint_detected' | 'knowledge_missing';
  source: 'agent';
  waitingSince: IsoDateTime | null;
  holdingMessageQueued: boolean;
}>;

export type ChannelUpdatedEvent = RealtimeEventBase<'channel.updated', {
  connectionId: Id;
  provider: ChannelProvider;
  status: ChannelConnectionStatus;
  revision: number | null;
  safeErrorCode: string | null;
  automatedRepliesEnabled: boolean | null;
  inboundIngestionEnabled: boolean | null;
}>;

export type LeadUpdatedEvent = RealtimeEventBase<'lead.updated', {
  leadId: Id;
  conversationId: Id | null;
  created: boolean;
  revision: number;
  status: LeadStatus;
  score: number;
  priority: Priority | null;
  assignedManagerId: Id | null;
  actorType: 'agent' | 'user';
}>;

/** Discriminated by `type`. Who receives what: conversation/message/draft/handoff need sales_operator.conversation.read, lead needs sales_operator.lead.read, channel needs workspace.read (viewers get channel events only). */
export type WorkspaceEvent =
  | ConversationCreatedEvent
  | ConversationUpdatedEvent
  | MessageCreatedEvent
  | MessageUpdatedEvent
  | DraftCreatedEvent
  | HandoffRequestedEvent
  | ChannelUpdatedEvent
  | LeadUpdatedEvent
  | CreditsUpdatedRealtimeEvent
  | CreditsAlertEvent
  | KnowledgeFollowUpProgressEvent
  | KnowledgeSourceUpdatedEvent
  | KnowledgeFactProposedEvent;

/** LIVE. Needs `credits.read`. The spendable balance changed. */
export type CreditsUpdatedRealtimeEvent = RealtimeEventBase<'credits.updated', CreditsUpdatedEvent>;

/**
 * LIVE. Needs `credits.read`. Sent once when the balance drops into a more serious level (20% left, 5% left,
 * none left), and only while credits are charged (`enforce`). Not sent for staying at a level or for a top-up.
 */
export type CreditsAlertEvent = RealtimeEventBase<'credits.alert', {
  type: Exclude<CreditWarningType, 'forecast_3_days'>;
  severity: CreditWarning['severity'];
  messageKey: string;
  balance: number;
}>;

/** LIVE. Needs `knowledge.read`. Counts so far for one waiting-customers job. */
export type KnowledgeFollowUpProgressEvent = RealtimeEventBase<'knowledge.follow_up.progress', WaitingCustomersProgress>;

/**
 * LIVE. Needs `knowledge.read`. A source moved a step on its way to being readable: `indexing` (25),
 * `extracting` (60), then `ready` or `failed` (100). Ids and counts only: refetch the source.
 */
export type KnowledgeSourceUpdatedEvent = RealtimeEventBase<'knowledge.source.updated', {
  sourceId: Id;
  stage: 'indexing' | 'extracting' | 'ready' | 'failed';
  /** 0–100. */
  progress: number;
  factCount: number | null;
  errorCode: string | null;
}>;

/**
 * LIVE. Needs `knowledge.read`. Reading a source left facts for the owner. One event per reading, with
 * counts, not one per fact.
 */
export type KnowledgeFactProposedEvent = RealtimeEventBase<'knowledge.fact.proposed', {
  sourceId: Id | null;
  proposed: number;
  autoApproved: number;
}>;

/** Lookup helper: `WorkspaceEventOf<'lead.updated'>`. */
export type WorkspaceEventOf<T extends RealtimeEventType> = Extract<WorkspaceEvent, { type: T }>;

// ------------------------------------------------------------------ account

export interface NotificationPreferences {
  email: { handoffRequested: boolean; dailyDigest: boolean };
  workingHours: {
    timezone: string;
    days: Array<{ day: Weekday; start: string; end: string }>;
  } | null;
  workspaces: Array<{ workspaceId: Id; muted: boolean }>;
}

export type DeviceStatus = 'pending' | 'active' | 'revoked' | 'blocked' | 'disabled';

export interface Device {
  id: Id;
  publicId: string;
  name?: string;
  platform: string;
  architecture: string;
  appVersion?: string;
  appBuild?: string;
  releaseChannel: 'stable' | 'beta' | 'alpha' | 'nightly' | 'internal';
  status: DeviceStatus;
  trustLevel: 'standard' | 'review_required' | 'blocked';
  firstSeenAt: IsoDateTime | null;
  lastSeenAt: IsoDateTime | null;
  approvedAt: IsoDateTime | null;
  revokedAt: IsoDateTime | null;
  revokeReason: string | null;
  current: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  /** NEW. */
  installationGroupId: string;
  /** NEW. */
  pairingCount: number;
}

export interface DeviceListQuery {
  /** Default `active`. */
  status?: DeviceStatus | 'all';
  includeRevoked?: boolean;
}

export interface DeviceList {
  devices: Device[];
}

export type DeviceRevokeRequest =
  | { deviceIds: Id[] }
  | { installationGroupId: string; keepLatest: true };

export interface DeviceRevokeResult {
  revokedDeviceIds: Id[];
  revokedDevices: number;
  revokedSessions: number;
}

export type SessionStatus = 'active' | 'revoked' | 'expired';

export interface Session {
  id: Id;
  type: 'web' | 'desktop';
  /** Stored status; may say active after expiry. */
  status: SessionStatus;
  /** NEW. */
  effectiveStatus: SessionStatus;
  /** @deprecated use isCurrent. */
  current: boolean;
  /** NEW. */
  isCurrent: boolean;
  deviceName: string | null;
  platform: string | null;
  /** CHANGED: populated from the user agent. */
  browser: string | null;
  /** NEW. */
  os: string | null;
  /** @deprecated use approxLocation. */
  approximateLocation: string | null;
  /** NEW. */
  approxLocation: string | null;
  createdAt: IsoDateTime;
  lastSeenAt: IsoDateTime | null;
  expiresAt: IsoDateTime | null;
  revokedAt: IsoDateTime | null;
}

export interface SessionListQuery {
  includeExpired?: boolean;
  includeRevoked?: boolean;
}

export interface SessionList {
  sessions: Session[];
}

// ------------------------------------------------------------------ billing

/** NEW. null = unlimited. Values TBD by product. */
export interface SalesEntitlements {
  enabled: boolean;
  channelLimit: number | null;
  memberLimit: number | null;
  monthlyConversationLimit: number | null;
}

export interface BillingSummary {
  workspace: Record<string, unknown>;
  subscription: Record<string, unknown>;
  entitlements: {
    booleans: Record<string, boolean>;
    limits: Record<string, number | null>;
    values: Record<string, string | null>;
    /** NEW. */
    sales?: SalesEntitlements;
  };
  usage: Array<Record<string, unknown>>;
  [key: string]: unknown;
}
