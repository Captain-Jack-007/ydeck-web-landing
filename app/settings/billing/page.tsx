"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, CreditCard, Gauge, ShieldCheck } from "lucide-react";
import { Alert, Button, ConfirmationDialog, EmptyState, Panel, SettingsHeader, SettingsRow, SkeletonBlock, StatusBadge, WorkspaceRequiredState } from "@/components/account/ui";
import { CreditsPanel } from "@/components/console/CreditsPanel";
import { BillingTabs } from "@/components/console/SectionTabs";
import { getHumanErrorMessage } from "@/src/api/client";
import type { MessageKey, Translate } from "@/src/i18n/translate";
import { formatDateTime } from "@/src/lib/format";
import { useBilling } from "@/src/providers/billing-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

const PAYMENT_STATE_LABELS: Record<string, MessageKey> = {
  not_required: "billing.payment.state.notRequired",
  healthy: "billing.payment.state.healthy",
  action_required: "billing.payment.state.actionRequired",
  past_due: "billing.payment.state.pastDue",
  unpaid: "billing.payment.state.unpaid",
  failed: "billing.payment.state.failed",
};

const SUBSCRIPTION_STATUS_LABELS: Record<string, MessageKey> = {
  free: "billing.status.free",
  trialing: "billing.status.trialing",
  incomplete: "billing.status.incomplete",
  incomplete_expired: "billing.status.incompleteExpired",
  active: "billing.status.active",
  past_due: "billing.status.pastDue",
  unpaid: "billing.status.unpaid",
  paused: "billing.status.paused",
  cancelled: "billing.status.cancelled",
  canceled: "billing.status.cancelled",
  expired: "billing.status.expired",
};

const BILLING_INTERVAL_LABELS: Record<string, MessageKey> = {
  monthly: "billing.plan.interval.monthly",
  annual: "billing.plan.interval.annual",
  custom: "billing.plan.interval.custom",
};

/** Server values with no key yet keep the old formatting: words split and capitalised. */
function formatStatus(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function subscriptionStatusLabel(status: string, t: Translate) {
  const key = SUBSCRIPTION_STATUS_LABELS[status];
  return key ? t(key) : formatStatus(status);
}

function billingIntervalLabel(interval: string, t: Translate) {
  const key = BILLING_INTERVAL_LABELS[interval];
  return key ? t(key) : t("billing.plan.interval.other", { interval: formatStatus(interval) });
}

function paymentStateLabel(state: string | undefined, t: Translate) {
  if (!state) return t("billing.payment.state.notRequired");
  const key = PAYMENT_STATE_LABELS[state];
  return key ? t(key) : state.replaceAll("_", " ");
}

function paymentNeedsAttention(state: string | undefined) {
  return state === "action_required" || state === "past_due" || state === "unpaid" || state === "failed";
}

function paymentStateTone(state: string | undefined) {
  if (state === "failed" || state === "unpaid" || state === "past_due") return "danger";
  if (state === "action_required") return "warning";
  return "neutral";
}

export default function BillingPage() {
  const { workspace } = useWorkspace();
  const { t, locale } = useI18n();
  const { summary, summaryStatus, summaryError, portal, cancel, reactivate, refreshBilling, refreshInvoices } = useBilling();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [busyAction, setBusyAction] = useState<"portal" | "cancel" | "reactivate" | null>(null);
  const [returnMessage, setReturnMessage] = useState<MessageKey | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ tone: "success" | "danger"; message: string } | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const handledReturn = useRef(false);
  const busy = busyAction !== null;
  const formatMetric = (value: string) => value.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  useEffect(() => {
    const success = searchParams.get("success") === "true";
    const cancelled = searchParams.get("cancelled") === "true";
    if (!workspace?.id || (!success && !cancelled)) {
      handledReturn.current = false;
      setReturnMessage(null);
      return;
    }
    if (handledReturn.current) {
      return;
    }
    handledReturn.current = true;
    setReturnMessage(success ? "billing.return.updated" : "billing.return.cancelled");
    void (async () => {
      try {
        await Promise.all([refreshBilling(), refreshInvoices(1)]);
        setReturnMessage(success ? "billing.return.synced" : "billing.return.checkoutCancelled");
      } catch (refreshError) {
        setActionFeedback({ tone: "danger", message: getHumanErrorMessage(refreshError) });
      } finally {
        router.replace("/settings/billing");
      }
    })();
  }, [refreshBilling, refreshInvoices, router, searchParams, workspace?.id]);

  async function runAction(
    actionName: "portal" | "cancel" | "reactivate",
    action: () => Promise<void>,
    successMessage?: string,
  ) {
    setBusyAction(actionName);
    setActionFeedback(null);
    try {
      await action();
      if (successMessage) {
        setActionFeedback({ tone: "success", message: successMessage });
      }
      return true;
    } catch (error) {
      setActionFeedback({ tone: "danger", message: getHumanErrorMessage(error) });
      return false;
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <>
      <SettingsHeader
        title={t("nav.billing")}
        description={t("billing.description")}
      />
      <BillingTabs />
      {returnMessage ? <Alert tone="success">{t(returnMessage)}</Alert> : null}
      {actionFeedback ? <Alert tone={actionFeedback.tone}>{actionFeedback.message}</Alert> : null}
      {!workspace ? (
        <WorkspaceRequiredState
          title={t("billing.noWorkspace.title")}
          description={t("billing.noWorkspace.text")}
        />
      ) : (
        <>
      {summary && (["past_due", "unpaid", "incomplete", "incomplete_expired"].includes(summary.subscription.status) || paymentNeedsAttention(summary.payment?.state)) ? (
        <Alert tone="warning" title={t("billing.attention.title")}>
          {t("billing.attention.text")}
        </Alert>
      ) : null}
      <Panel
        title={t("billing.subscription.title")}
        description={t("billing.subscription.description", { workspace: workspace.name })}
        className="account-panel--feature"
      >
        {summaryStatus === "loading" || summaryStatus === "idle" ? (
          <SkeletonBlock rows={4} />
        ) : summaryStatus === "error" ? (
          <EmptyState
            title={t("billing.summaryError.title")}
            action={<Button type="button" variant="secondary" onClick={() => void refreshBilling()}>{t("common.tryAgain")}</Button>}
          >
            {summaryError ?? t("billing.summaryError.text")}
          </EmptyState>
        ) : summary ? (
          <div className="billing-console">
            <div className="billing-plan-summary">
              <div>
                <span>{t("billing.plan.current")}</span>
                <h2>{summary.subscription.planName ?? summary.subscription.planKey}</h2>
                <p>{summary.subscription.billingInterval ? billingIntervalLabel(summary.subscription.billingInterval, t) : t("billing.plan.interval.none")}</p>
              </div>
              <StatusBadge tone={summary.subscription.status}>{subscriptionStatusLabel(summary.subscription.status, t)}</StatusBadge>
            </div>
            <div className="settings-row-list settings-row-list--embedded">
              <SettingsRow
                icon={<ShieldCheck size={18} />}
                label={t("billing.permissions.label")}
                value={summary.canManageBilling ? t("billing.permissions.manage.value") : t("billing.permissions.view.value")}
                detail={summary.canManageBilling ? t("billing.permissions.manage.detail") : t("billing.permissions.view.detail")}
                status={<StatusBadge tone={summary.canManageBilling ? "owner" : "member"}>{summary.canManageBilling ? t("billing.permissions.manage.badge") : t("billing.permissions.view.badge")}</StatusBadge>}
              />
              <SettingsRow
                icon={<CreditCard size={18} />}
                label={t("billing.payment.label")}
                value={paymentStateLabel(summary.payment?.state, t)}
                detail={[
                  summary.payment?.nextBillingAt && summary.payment.state !== "not_required"
                    ? t("billing.payment.next", { date: formatDateTime(summary.payment.nextBillingAt, locale) })
                    : null,
                  summary.payment?.lastPaidAt ? t("billing.payment.lastPaid", { date: formatDateTime(summary.payment.lastPaidAt, locale) }) : null,
                ].filter(Boolean).join(" · ") || t("billing.payment.none")}
                status={<StatusBadge tone={paymentStateTone(summary.payment?.state)}>{paymentStateLabel(summary.payment?.state, t)}</StatusBadge>}
              />
              <SettingsRow
                icon={<CalendarClock size={18} />}
                label={summary.subscription.cancelAtPeriodEnd ? t("billing.period.ending.label") : t("billing.period.renewing.label")}
                value={formatDateTime(summary.subscription.cancellationEffectiveAt ?? summary.subscription.currentPeriodEnd ?? summary.subscription.effectiveUntil ?? null, locale)}
                detail={summary.subscription.cancelAtPeriodEnd ? t("billing.period.ending.detail") : t("billing.period.renewing.detail")}
                status={<StatusBadge tone={summary.subscription.cancelAtPeriodEnd ? "warning" : "active"}>{summary.subscription.cancelAtPeriodEnd ? t("billing.period.ending.badge") : t("billing.status.active")}</StatusBadge>}
              />
            </div>
          </div>
        ) : (
          <EmptyState title={t("billing.summaryEmpty.title")}>
            {t("billing.summaryEmpty.text")}
          </EmptyState>
        )}
        {summary && Object.values(summary.availableActions).some(Boolean) ? <div className="account-actions account-actions--section">
          {summary?.availableActions?.canOpenPortal ? (
            <Button loading={busyAction === "portal"} type="button" onClick={() => void runAction("portal", portal)} disabled={busy}>
              {t("billing.action.portal")}
            </Button>
          ) : null}
          {summary?.availableActions?.canCancel ? <Button
            variant="secondary"
            type="button"
            onClick={() => setCancelDialogOpen(true)}
            disabled={busy}
          >
            {t("billing.action.cancel")}
          </Button> : null}
          {summary?.availableActions?.canReactivate ? <Button
            variant="secondary"
            loading={busyAction === "reactivate"}
            type="button"
            onClick={() => void runAction("reactivate", reactivate, t("billing.reactivate.success"))}
            disabled={busy}
          >
            {t("billing.action.reactivate")}
          </Button> : null}
        </div> : null}
        {!summary?.availableActions?.canOpenPortal && summary ? (
          <div className="account-meta account-meta--section">
            {t("billing.portal.unavailable")}
          </div>
        ) : null}
      </Panel>

      <Panel title={t("billing.usage.title")} description={t("billing.usage.description")}>
        {summaryStatus === "loading" || summaryStatus === "idle" ? (
          <SkeletonBlock rows={3} />
        ) : summary?.usage?.length ? (
          <div className="usage-list">
            {summary.usage.map((item) => (
              <div className="usage-item" key={item.metric}>
                <span className="usage-item__icon" aria-hidden><Gauge size={17} /></span>
                <div className="usage-item__body">
                  <strong>{formatMetric(item.metric)}</strong>
                  <small>
                    {item.limit == null ? t("billing.usage.usedUnlimited", { used: item.used }) : t("billing.usage.usedOfLimit", { used: item.used, limit: item.limit })}
                  </small>
                  <span>{item.periodEnd ? t("billing.usage.periodEnd", { date: formatDateTime(item.periodEnd, locale) }) : t("billing.usage.periodNone")}</span>
                </div>
                <StatusBadge tone={item.remaining === 0 ? "danger" : "neutral"}>
                  {item.remaining == null ? t("billing.usage.unlimited") : t("billing.usage.remaining", { remaining: item.remaining })}
                </StatusBadge>
                {item.limit != null ? (
                  <span className="usage-meter" aria-label={t("billing.usage.meter", { metric: item.metric })}>
                    <span style={{ width: `${Math.min(100, Math.max(0, (item.used / item.limit) * 100))}%` }} />
                  </span>
                ) : null}
              </div>
            ))}
            <p className="usage-scope-note">{t("billing.usage.scopeNote")}</p>
          </div>
        ) : (
          <EmptyState title={t("billing.usage.empty.title")}>
            {t("billing.usage.empty.text")}
          </EmptyState>
        )}
      </Panel>

      <CreditsPanel />
      <ConfirmationDialog
        open={cancelDialogOpen}
        title={t("billing.cancelDialog.title")}
        description={t("billing.cancelDialog.description")}
        confirmLabel={t("billing.action.cancel")}
        confirmVariant="danger"
        loading={busyAction === "cancel"}
        onCancel={() => setCancelDialogOpen(false)}
        onConfirm={() => {
          void (async () => {
            const cancelled = await runAction("cancel", cancel, t("billing.cancel.success"));
            if (cancelled) {
              setCancelDialogOpen(false);
            }
          })();
        }}
      >
        <p className="account-meta">
          {t("billing.cancelDialog.accessUntil", { date: formatDateTime(summary?.subscription.cancellationEffectiveAt ?? summary?.subscription.currentPeriodEnd ?? null, locale) })}
        </p>
      </ConfirmationDialog>
        </>
      )}
    </>
  );
}
