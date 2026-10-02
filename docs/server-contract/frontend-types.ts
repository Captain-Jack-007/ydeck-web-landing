/**
 * YDeck web console API types — PROPOSAL.
 *
 * Hand-written mirror of docs/api-audit/proposal/openapi.yaml (OpenAPI 3.1, version 0.1.0-proposal).
 * Nothing here is generated or implemented yet. Fields marked NEW are proposed additions to existing
 * routes; types for `x-status: new` operations describe routes that do not exist.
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
  // NEW (proposal)
  | 'sales_operator.conversation.assign'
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
  };
  qualificationFields: LeadFieldDefinition[];
  behavior: {
    tone: string;
    disclosure: LocalizedText;
    greeting: LocalizedText;
    maximumQuestionsBeforeHandoff: number;
    responseDelaySeconds: number;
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
  /** NEW. */
  state?: ConsoleConversationState;
  /** Shared counter (reset by any reader today). */
  unreadCount: number;
  /** NEW. Per-user unread count. */
  unreadForCaller?: number;
  detectedLanguage: CustomerLanguage;
  detectedIntent: string | null;
  priority: Priority;
  assignedManagerId: Id | null;
  manualTakeoverActive: boolean;
  summary: string | null;
  lastMessageAt: IsoDateTime | null;
  lastCustomerMessageAt: IsoDateTime | null;
  lastAgentMessageAt: IsoDateTime | null;
  closedAt: IsoDateTime | null;
  /** NEW. */
  waitingSince?: IsoDateTime | null;
  revision: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface ConversationListItem extends Conversation {
  customer: { displayName: string | null; username: string | null; /** NEW. */ avatarUrl?: string | null };
  channel: { provider: ChannelProvider; accountName: string | null; username: string | null; status: ChannelConnectionStatus | null };
  lead: { status: LeadStatus; score: number } | null;
  mode: 'human_takeover' | 'ai_active';
  latestMessage: { text: string | null; kind: MessageKind; direction: MessageDirection | null; at: IsoDateTime } | null;
  needsAttention: boolean;
  /** NEW. */
  assignee?: UserRef | null;
}

export interface ConversationListQuery {
  /** NEW. Prefix on customer name / handle (min 2 chars). */
  q?: string;
  /** NEW. `me`, a userId, or `none`. */
  assignee?: 'me' | 'none' | (string & {});
  /** NEW. Comma-separated on the wire. */
  state?: ConsoleConversationState[];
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

/** NEW. */
export interface ReplyWindow {
  /** null for Telegram (no window) or no inbound message yet. */
  closesAt: IsoDateTime | null;
  isOpen: boolean;
  /** Only when the Meta Human Agent feature is approved; otherwise null. */
  humanAgentClosesAt: IsoDateTime | null;
}

/** NEW. */
export interface Escalation {
  reasonCode: EscalationReasonCode;
  reasonText: string;
  detectedAt: IsoDateTime;
  source: EscalationSource;
  handoffId?: Id | null;
  decisionId?: Id | null;
}

/** NEW. */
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
  /** NEW. */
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
  /** NEW. */
  conversationId?: Id;
  direction: MessageDirection;
  actor: MessageActor;
  /** NEW. */
  author?: MessageAuthor;
  kind: MessageKind;
  text: string | null;
  attachments: Array<Record<string, unknown>>;
  sentAt: IsoDateTime;
  /** NEW. */
  createdAt?: IsoDateTime;
  deliveryStatus: DeliveryStatus;
  suggestionStatus: SuggestionStatus | null;
  safeErrorCode: string | null;
}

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
  /** NEW. */
  replyWindow: ReplyWindow;
  /** NEW. */
  escalation: Escalation | null;
  /** NEW. */
  customer: ConversationCustomer;
  /** NEW. */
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
  /** Required for the web: one UUID per user action, reused on retry. */
  idempotencyKey: string;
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

export interface ApproveSuggestionRequest {
  idempotencyKey: string;
}

export interface EditAndSendRequest {
  text: string;
  idempotencyKey: string;
}

export interface EditAndSendResult {
  suggestion: { id: Id; status: SuggestionStatus; originalText: string | null };
  outboundMessage: { id: Id; text: string | null; deliveryStatus: DeliveryStatus };
}

// ------------------------------------------------------------------ agent trail + preview

export interface AgentDecisionSource {
  type: 'knowledge_source' | 'knowledge_chunk' | 'company_fact' | 'configuration';
  id: Id;
  title: string;
}

export interface AgentDecision {
  id: Id;
  messageId: Id;
  replyMessageId?: Id | null;
  at: IsoDateTime;
  intent: string | null;
  language: CustomerLanguage;
  decision: AgentDecisionType;
  /** EscalationReasonCode for escalated; automation-policy code for drafted/skipped; null for replied. */
  reasonCode: string | null;
  reasonText: string | null;
  sources: AgentDecisionSource[];
  confidence: number | null;
  policyFlags: string[];
  model: string | null;
}

export type AgentTrailResponse = CursorPage<AgentDecision>;

export interface AgentPreviewRequest {
  message: string;
  language?: CustomerLanguage;
  channelProvider?: ChannelProvider;
}

export interface AgentPreviewResponse {
  reply: string | null;
  decision: AgentDecisionType;
  escalate: boolean;
  reasonCode: string | null;
  reasonText?: string | null;
  language?: CustomerLanguage;
  intent?: string | null;
  confidence?: number | null;
  sources: AgentDecisionSource[];
  /** Always false: preview never sends. */
  wouldSend: false;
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

export interface KnowledgeSource {
  id: Id;
  sourceType: string;
  sourceFormat: string | null;
  state: string;
  sourceVersion: number;
  contentHash: string | null;
  extractionStatus: string;
  approvalStatus: string;
  activeState: string;
  title: string;
  file: { filename: string; mimeType: string | null; sizeBytes: number | null } | null;
  pageCount: number;
  chunkCount: number;
  embedding: { model: string | null; dimensions: number };
  companyExtraction: Record<string, unknown>;
  processingError: { code: string; message: string } | null;
  approvedAt: IsoDateTime | null;
  processedAt: IsoDateTime | null;
  disabledAt: IsoDateTime | null;
  lastIndexedAt: IsoDateTime | null;
  createdAt: IsoDateTime | null;
  updatedAt: IsoDateTime | null;
  /** NEW. */
  updatedBy?: UserRef | null;
  /** GET by id only. */
  content?: unknown;
}

export interface KnowledgeSourceList {
  sources: KnowledgeSource[];
}

export interface QaEntry {
  question: string;
  answer: string;
  language?: 'uz' | 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'en' | 'zh';
  section?: string;
}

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

export interface KnowledgeSearchResponse {
  query: string;
  results: Array<Record<string, unknown>>;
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
  /** NEW. */
  stage: ConsoleLeadStage;
  priority: Priority;
  nextAction: string | null;
  score: number;
  scoreExplanations: unknown[];
  fields: Record<string, string | number | boolean | null>;
  assignedManagerId: Id | null;
  qualifiedAt: IsoDateTime | null;
  convertedAt: IsoDateTime | null;
  lostAt: IsoDateTime | null;
  /** NEW. */
  value: Money | null;
  /** NEW. */
  interest: string | null;
  /** NEW. */
  city: string | null;
  /** NEW (list rows). */
  customer?: { displayName: string | null; username: string | null };
  revision: number;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export type LeadSort = 'priority' | 'recent_activity' | 'created_at' | 'stage' | 'follow_up';

export interface LeadListQuery {
  /** NEW. */
  q?: string;
  /** NEW. Mutually exclusive with status. */
  stage?: ConsoleLeadStage;
  status?: LeadStatus;
  provider?: ChannelProvider;
  managerId?: Id;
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
  /** NEW. */
  value?: Money | null;
  /** NEW. */
  interest?: string | null;
  /** NEW. */
  city?: string | null;
  /** NEW. */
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

// ------------------------------------------------------------------ realtime (SSE)

export type RealtimeEventType =
  | 'conversation.created'
  | 'conversation.updated'
  | 'message.created'
  | 'message.updated'
  | 'draft.created'
  | 'handoff.requested'
  | 'channel.updated'
  | 'lead.updated'
  | 'activity.created'
  // control events (no SSE `id:` line; never move the cursor)
  | 'ready'
  | 'reset'
  | 'reauth'
  | 'forbidden'
  | 'overflow';

/**
 * Opaque SSE cursor (event `id`, `Last-Event-ID`, `?cursor=`). The server currently uses a per-workspace
 * monotonic `seq`, but clients must treat it as an opaque string: never parse, compare or increment it.
 */
export type RealtimeCursor = string;

interface RealtimeEventBase<TType extends RealtimeEventType, TData> {
  /** Opaque cursor; send back as Last-Event-ID or ?cursor=. */
  id: RealtimeCursor;
  type: TType;
  workspaceId: Id;
  at: IsoDateTime;
  /** Ids and changed fields only; refetch details. */
  data: TData;
}

export type ConversationCreatedEvent = RealtimeEventBase<'conversation.created', {
  conversationId: Id;
  connectionId: Id;
  provider: ChannelProvider;
  state: ConsoleConversationState;
}>;

export type ConversationUpdatedEvent = RealtimeEventBase<'conversation.updated', {
  conversationId: Id;
  revision: number;
  changed: string[];
  state?: ConsoleConversationState;
  assignedManagerId?: Id | null;
}>;

export type MessageCreatedEvent = RealtimeEventBase<'message.created', {
  conversationId: Id;
  messageId: Id;
  direction: MessageDirection;
  actor: MessageActor;
  kind: MessageKind;
}>;

export type MessageUpdatedEvent = RealtimeEventBase<'message.updated', {
  conversationId: Id;
  messageId: Id;
  changed: string[];
  deliveryStatus?: DeliveryStatus;
  safeErrorCode?: string | null;
}>;

export type DraftCreatedEvent = RealtimeEventBase<'draft.created', {
  conversationId: Id;
  suggestionId: Id;
}>;

export type HandoffRequestedEvent = RealtimeEventBase<'handoff.requested', {
  conversationId: Id;
  handoffId: Id;
  reasonCode: EscalationReasonCode;
  source: EscalationSource;
}>;

export type ChannelUpdatedEvent = RealtimeEventBase<'channel.updated', {
  connectionId: Id;
  provider: ChannelProvider;
  status: ChannelConnectionStatus;
  changed: string[];
}>;

export type LeadUpdatedEvent = RealtimeEventBase<'lead.updated', {
  leadId: Id;
  conversationId: Id | null;
  revision: number;
  changed: string[];
  stage?: ConsoleLeadStage;
}>;

export type ActivityCreatedEvent = RealtimeEventBase<'activity.created', {
  activityId: Id;
  actorType: ActorType;
  action: string;
}>;

/**
 * Sent just before the server closes the stream at access-token expiry (or session revocation).
 * Wire frame has no `id:` line (does not move the cursor); data is `{ reason }`. The client refreshes
 * the token and reconnects with the last received event id as Last-Event-ID.
 */
export interface ReauthEvent {
  type: 'reauth';
  data: { reason: 'access_token_expired' | 'session_revoked' };
}

/** Control event: replay finished (or no cursor given); the stream is live. `seq` is an opaque cursor. */
export interface ReadyEvent {
  type: 'ready';
  data: { seq: RealtimeCursor };
}

/**
 * Control event: the resume cursor cannot be honoured. Clear cached state and refetch lists via REST;
 * the stream continues from the current position. Not an HTTP error.
 */
export interface ResetEvent {
  type: 'reset';
  data: { reason: 'EVENT_CURSOR_EXPIRED' | 'EVENT_CURSOR_UNKNOWN' | 'REPLAY_BACKLOG_TOO_LARGE' };
}

/** Control event, then stream close: membership removed. Stop reconnecting and leave the workspace. */
export interface ForbiddenEvent {
  type: 'forbidden';
  data: { reason: 'membership_removed' | 'workspace_access_revoked' };
}

/** Control event, then stream close: per-connection send queue exceeded. Refetch lists and reconnect. */
export interface OverflowEvent {
  type: 'overflow';
  data: { reason: 'send_queue_overflow' };
}

/** Discriminated by `type`. */
export type RealtimeEvent =
  | ConversationCreatedEvent
  | ConversationUpdatedEvent
  | MessageCreatedEvent
  | MessageUpdatedEvent
  | DraftCreatedEvent
  | HandoffRequestedEvent
  | ChannelUpdatedEvent
  | LeadUpdatedEvent
  | ActivityCreatedEvent
  | ReadyEvent
  | ResetEvent
  | ReauthEvent
  | ForbiddenEvent
  | OverflowEvent;

/** Lookup helper: `RealtimeEventOf<'lead.updated'>`. */
export type RealtimeEventOf<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>;

export interface RealtimeStreamQuery {
  /** Opaque; same as Last-Event-ID. Replay retention is 7 days (older → in-stream `reset` with reason EVENT_CURSOR_EXPIRED). */
  cursor?: RealtimeCursor;
  /** Comma-separated on the wire. */
  types?: RealtimeEventType[];
}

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
