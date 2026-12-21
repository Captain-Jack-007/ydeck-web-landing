import { apiRequest } from "@/src/api/client";
import type { Page, PublicInvoice, PublicPlan, WorkspaceBillingSummary } from "@/src/api/types";

export type BillingInterval = "monthly" | "annual";

export async function listPlans() {
  return apiRequest<PublicPlan[]>("/api/v1/plans", {
    auth: false,
    retryOnAuth: false,
  });
}

export async function getBillingSummary(workspaceId: string) {
  return apiRequest<WorkspaceBillingSummary>(`/api/v1/workspaces/${encodeURIComponent(workspaceId)}/billing`);
}

export async function createCheckout(input: {
  workspaceId: string;
  planKey: string;
  billingInterval: BillingInterval;
  successReturnPath: string;
  cancelReturnPath: string;
  idempotencyKey: string;
}) {
  return apiRequest<{ checkoutSessionId: string; checkoutUrl: string; expiresAt: string | null }>(
    "/api/v1/billing/checkout",
    {
      method: "POST",
      body: input,
    },
  );
}

export async function openBillingPortal(input: { workspaceId: string; returnPath: string }) {
  return apiRequest<{ portalUrl: string; expiresAt: string | null }>("/api/v1/billing/portal", {
    method: "POST",
    body: input,
  });
}

export async function changePlan(input: {
  workspaceId: string;
  planKey: string;
  billingInterval: BillingInterval;
  changeTiming?: "immediate";
}) {
  return apiRequest<{ ok: true }>("/api/v1/billing/subscription/change-plan", {
    method: "POST",
    body: input,
  });
}

export async function cancelSubscription(input: {
  workspaceId: string;
  timing?: "period_end" | "immediate";
  reason?: string;
}) {
  return apiRequest<{ ok: true }>("/api/v1/billing/subscription/cancel", {
    method: "POST",
    body: input,
  });
}

export async function reactivateSubscription(workspaceId: string) {
  return apiRequest<{ ok: true }>("/api/v1/billing/subscription/reactivate", {
    method: "POST",
    body: { workspaceId },
  });
}

export async function listInvoices(workspaceId: string, page = 1, limit = 25) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  const response = await apiRequest<Page<PublicInvoice> & { totalPages?: number }>(
    `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/billing/invoices?${params.toString()}`,
  );
  // The route sends `totalPages`, not `hasNextPage`; without this the pager never appeared.
  return {
    ...response,
    hasNextPage: response.hasNextPage ?? (typeof response.totalPages === "number" ? response.page < response.totalPages : undefined),
  } satisfies Page<PublicInvoice>;
}

/* --- Payme and Click ------------------------------------------------------------ */

export type LocalPaymentProvider = "payme" | "click";

/** What a Payme or Click order buys: a month of a credit plan, or a top-up pack. */
export type LocalCheckoutItem = { kind: "plan"; planKey: string } | { kind: "topup"; packId: string };

/**
 * An order paid through Payme or Click. `status` is the payment's; `fulfilled`
 * says the credits or the plan month are in place. Amounts are in tiyin.
 */
export type LocalPaymentOrder = {
  id: string;
  orderNumber: number;
  provider: LocalPaymentProvider;
  environment: "test" | "production";
  kind: "plan" | "topup";
  planKey: string | null;
  packId: string | null;
  credits: number;
  title: string;
  amountMinor: number;
  currency: "UZS";
  status: "pending" | "paid" | "cancelled" | "expired";
  fulfilled: boolean;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
};

/** The summary's Payme and Click part. Absent on a server without them. */
export type LocalPaymentsSummary = {
  providers: LocalPaymentProvider[];
  canPay: boolean;
  prepaid: { provider: LocalPaymentProvider; paidUntil: string; active: boolean } | null;
};

export function localPaymentsOf(summary: { readonly [key: string]: unknown } | null): LocalPaymentsSummary {
  const value = summary?.localPayments as Partial<LocalPaymentsSummary> | undefined;
  const providers = Array.isArray(value?.providers)
    ? value.providers.filter((provider): provider is LocalPaymentProvider => provider === "payme" || provider === "click")
    : [];
  return { providers, canPay: value?.canPay === true && providers.length > 0, prepaid: value?.prepaid ?? null };
}

/** Starts a Payme or Click payment. Send the person to `redirectUrl`. */
export async function createLocalCheckout(input: {
  workspaceId: string;
  provider: LocalPaymentProvider;
  item: LocalCheckoutItem;
  returnPath: string;
  idempotencyKey: string;
  language?: "uz" | "ru" | "en";
}) {
  return apiRequest<LocalPaymentOrder & { redirectUrl: string }>("/api/v1/billing/local-checkout", {
    method: "POST",
    body: input,
  });
}

/** An order by its number, as the return page receives it. */
export async function getLocalOrder(workspaceId: string, orderNumber: string, signal?: AbortSignal) {
  return apiRequest<LocalPaymentOrder>(
    `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/billing/local-orders/${encodeURIComponent(orderNumber)}`,
    { signal },
  );
}

/** Where the return page leads: the order is done, still moving, or did not go through. */
export function localOrderOutcome(order: Pick<LocalPaymentOrder, "status" | "fulfilled"> | null): "success" | "processing" | "failed" {
  if (!order) return "processing";
  if (order.status === "paid") return order.fulfilled ? "success" : "processing";
  if (order.status === "pending") return "processing";
  return "failed";
}
