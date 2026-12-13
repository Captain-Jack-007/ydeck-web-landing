export type AuthenticationMethod =
  | "google_oauth"
  | "email_password"
  | "email_code";

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
    retryable?: boolean;
  };
};

export type CurrentUser = {
  id: string;
  primaryEmail: string;
  displayName?: string;
  avatarUrl?: string | null;
  status: "pending_verification" | "active" | "suspended" | "restricted" | "deletion_pending" | "deleted";
  emailVerified: boolean;
  authenticationMethods: AuthenticationMethod[];
  createdAt: string;
};

export type WebAuthenticationResponse = {
  user: CurrentUser;
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  sessionId: string;
  clientType: "web";
};

export type EmailChallengeResponse = {
  challengeId: string;
  expiresAt: string;
  resendAfterSeconds: number;
};

export type RegistrationChallengeResponse = EmailChallengeResponse & {
  status: "verification_required";
};

export type PasswordResetChallengeResponse = EmailChallengeResponse & {
  status: "accepted";
};

export type EmailChallengePurpose =
  | "register"
  | "login"
  | "verify_email"
  | "reset_password"
  | "change_email";

export type SafeUserProfile = {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  preferredLanguage: "en" | "ru" | "uz-Latn" | "uz-Cyrl" | "zh" | string;
  timeZone: string | null;
  locale: string | null;
  accountStatus: "active" | "suspended" | "restricted" | "deletion_pending" | "deleted" | string;
  deletionRequestedAt: string | null;
  deletionScheduledFor: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AccountSecuritySummary = {
  emailVerified?: boolean;
  authenticationMethods?: AuthenticationMethod[];
  passwordConfigured?: boolean;
  activeSessionCount?: number;
  activeDesktopDeviceCount?: number;
  lastPasswordChangedAt?: string | null;
  lastEmailChangedAt?: string | null;
  deletionPending?: boolean;
  deletionRequestedAt?: string | null;
  deletionScheduledFor?: string | null;
  accountStatus?: string;
  [key: string]: unknown;
};

export type AccountSession = {
  id: string;
  current?: boolean;
  type?: "web" | "desktop" | string;
  status?: string;
  deviceName?: string | null;
  platform?: string | null;
  browser?: string | null;
  approximateLocation?: string | null;
  createdAt?: string;
  lastSeenAt?: string | null;
  expiresAt?: string | null;
  revokedAt?: string | null;
  [key: string]: unknown;
};

export type WorkspacePermission = string;

export type Workspace = {
  id: string;
  name: string;
  slug?: string | null;
  type?: "personal" | "organization" | string;
  status?: "active" | "suspended" | "archived" | string;
  role?: string;
  permissions?: WorkspacePermission[];
  isCurrent?: boolean;
  [key: string]: unknown;
};

export type WorkspaceMembership = {
  id?: string;
  role: "owner" | "admin" | "member" | "viewer" | string;
  status?: string;
  permissions?: WorkspacePermission[];
  [key: string]: unknown;
};

export type WorkspaceMember = {
  id?: string;
  userId?: string;
  displayName?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  role?: string;
  status?: string;
  joinedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  /** As sent by the members route; listWorkspaceMembers lifts these fields to the top level. */
  user?: { id?: string; email?: string | null; displayName?: string | null; avatarUrl?: string | null } | null;
  [key: string]: unknown;
};

export type WorkspaceCurrentResponse = {
  workspace: Workspace;
  membership: WorkspaceMembership;
  permissions: WorkspacePermission[];
};

export type PlanOffer = {
  billingInterval: "monthly" | "annual" | "custom" | string;
  amountMinor: number;
  currency: string;
  label?: string | null;
  [key: string]: unknown;
};

/** As GET /api/v1/plans sends it: entitlements are flat `features` / `limits` / `values` maps. */
export type PublicPlan = {
  id?: string;
  key: string;
  name?: string;
  planName?: string;
  label?: string | null;
  type?: "free" | "paid" | "enterprise" | string;
  purchaseMode: "free" | "self_service" | "contact_sales" | string;
  planVersionId?: string;
  offers?: PlanOffer[];
  features?: Record<string, boolean>;
  limits?: Record<string, number | null>;
  values?: Record<string, string | null>;
  [key: string]: unknown;
};

export type SubscriptionStatus =
  | "free"
  | "trialing"
  | "incomplete"
  | "incomplete_expired"
  | "active"
  | "past_due"
  | "unpaid"
  | "paused"
  | "cancelled"
  | "expired"
  | string;

export type SubscriptionSummary = {
  planKey: string;
  planVersionId?: string | null;
  planName?: string | null;
  billingInterval?: "monthly" | "annual" | "custom" | string | null;
  status: SubscriptionStatus;
  effectiveFrom?: string | null;
  effectiveUntil?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  cancellationEffectiveAt?: string | null;
  providerManaged?: boolean;
  [key: string]: unknown;
};

/** `state` comes from the server's paymentStateFor(subscription status). */
export type PaymentState = "not_required" | "healthy" | "action_required" | "past_due" | "unpaid" | "failed";

export type PaymentSummary = {
  state?: PaymentState | string;
  lastPaidAt?: string | null;
  nextBillingAt?: string | null;
  currency?: string | null;
  [key: string]: unknown;
};

export type EntitlementSummary = {
  booleans?: Record<string, boolean>;
  limits?: Record<string, number | null>;
  values?: Record<string, string | null>;
  resolvedAt?: string;
  expiresAt?: string | null;
  [key: string]: unknown;
};

export type UsageSummary = {
  metric: string;
  used: number;
  limit: number | null;
  remaining: number | null;
  periodStart?: string;
  periodEnd?: string;
};

export type BillingActions = {
  canCheckout?: boolean;
  canUpgrade?: boolean;
  canDowngrade?: boolean;
  canCancel?: boolean;
  canReactivate?: boolean;
  canOpenPortal?: boolean;
  [key: string]: unknown;
};

export type WorkspaceBillingSummary = {
  workspaceId?: string;
  canManageBilling?: boolean;
  availableActions: BillingActions;
  subscription: SubscriptionSummary;
  payment?: PaymentSummary | null;
  entitlements?: EntitlementSummary | null;
  usage?: UsageSummary[];
  [key: string]: unknown;
};

/** Amounts are in the currency's minor unit (cents, tiyin), as the billing provider reports them. */
export type PublicInvoice = {
  id: string;
  /** The provider's invoice number; null for invoices recorded before it was stored. */
  number?: string | null;
  status?: string;
  amountDue?: number | null;
  amountPaid?: number | null;
  amountRemaining?: number | null;
  currency?: string | null;
  createdAt?: string;
  dueAt?: string | null;
  paidAt?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  hostedInvoiceUrl?: string | null;
  invoicePdfUrl?: string | null;
  [key: string]: unknown;
};

export type Page<T> = {
  items: T[];
  page: number;
  limit: number;
  total?: number;
  totalPages?: number;
  hasNextPage?: boolean;
};

export type AccountDesktopDevice = {
  id: string;
  publicId?: string | null;
  name?: string | null;
  platform?: "macos" | "windows" | "linux" | "unknown" | string;
  architecture?: "arm64" | "x64" | "universal" | "unknown" | string;
  appVersion?: string | null;
  appBuild?: string | null;
  releaseChannel?: "stable" | "beta" | "alpha" | "nightly" | "internal" | string;
  status?: "pending" | "active" | "revoked" | "blocked" | "disabled" | string;
  trustLevel?: "standard" | "review_required" | "blocked" | string;
  current?: boolean;
  firstSeenAt?: string | null;
  lastSeenAt?: string | null;
  approvedAt?: string | null;
  revokedAt?: string | null;
  revokeReason?: string | null;
  [key: string]: unknown;
};

export type PairingApprovalResponse = {
  status: "approved";
  device: {
    name?: string;
    platform: "macos" | "windows" | "linux" | "unknown";
    architecture: "arm64" | "x64" | "universal" | "unknown";
    appVersion: string;
    appBuild?: string;
    releaseChannel: "stable" | "beta" | "alpha" | "nightly" | "internal";
  };
};

export type PairingDenialResponse = {
  status: "denied";
};
