"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Panel, SettingsHeader, SkeletonBlock, WorkspaceRequiredState } from "@/components/account/ui";
import { BillingTabs } from "@/components/console/SectionTabs";
import * as billingApi from "@/src/api/billing";
import type { LocalPaymentOrder } from "@/src/api/billing";
import { getHumanErrorMessage } from "@/src/api/client";
import { formatCurrencyMinor } from "@/src/lib/format";
import { useBilling } from "@/src/providers/billing-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/** Checks every 3 seconds for 2 minutes: the provider tells the server a moment after it tells the browser. */
const POLL_MS = 3000;
const POLL_LIMIT = 40;

/**
 * Where Payme and Click send the person back to after paying. The link carries
 * the order number; the page asks the server how the order stands, because only
 * the server hears from the provider whether the money arrived.
 */
export default function LocalPaymentReturnPage() {
  const { t, tn, locale } = useI18n();
  const { workspace } = useWorkspace();
  const { refreshBilling } = useBilling();
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order") ?? "";
  const [order, setOrder] = useState<LocalPaymentOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const workspaceId = workspace?.id ?? null;
  const outcome = billingApi.localOrderOutcome(order);

  useEffect(() => {
    if (!workspaceId || !/^\d{1,15}$/.test(orderNumber)) return;
    const controller = new AbortController();
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setOrder(null);
    setError(null);
    setGaveUp(false);
    const check = async () => {
      attempts += 1;
      try {
        const next = await billingApi.getLocalOrder(workspaceId, orderNumber, controller.signal);
        if (controller.signal.aborted) return;
        setOrder(next);
        if (billingApi.localOrderOutcome(next) !== "processing") {
          if (next.status === "paid") void refreshBilling().catch(() => undefined);
          return;
        }
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(getHumanErrorMessage(loadError));
        return;
      }
      if (attempts >= POLL_LIMIT) {
        setGaveUp(true);
        return;
      }
      timer = setTimeout(() => void check(), POLL_MS);
    };
    void check();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [orderNumber, refreshBilling, workspaceId]);

  const number = (value: number) => value.toLocaleString("en-US").replaceAll(",", "\u00a0");
  const what = order
    ? order.kind === "topup"
      ? tn("credits.amount", order.credits, { count: number(order.credits) })
      : order.title
    : "";

  return (
    <>
      <SettingsHeader title={t("nav.billing")} description={t("billing.description")} />
      <BillingTabs />
      {!workspace ? (
        <WorkspaceRequiredState title={t("billing.noWorkspace.title")} description={t("billing.noWorkspace.text")} />
      ) : !/^\d{1,15}$/.test(orderNumber) ? (
        <Alert tone="warning">{t("pay.return.noOrder")}</Alert>
      ) : (
        <Panel title={t("pay.return.title", { number: orderNumber })}>
          {error ? (
            <Alert tone="danger">{error}</Alert>
          ) : !order ? (
            <SkeletonBlock rows={2} />
          ) : outcome === "success" ? (
            <Alert tone="success" title={t("pay.return.success.title")}>
              {order.kind === "topup"
                ? t("pay.return.success.topup", { what })
                : t("pay.return.success.plan", { what })}
            </Alert>
          ) : outcome === "failed" ? (
            <Alert tone="danger" title={t("pay.return.failed.title")}>
              {order.status === "expired" ? t("pay.return.failed.expired") : t("pay.return.failed.cancelled")}
            </Alert>
          ) : gaveUp ? (
            <Alert tone="warning" title={t("pay.return.slow.title")}>
              {t("pay.return.slow.text")}
            </Alert>
          ) : (
            <Alert tone="info" title={t("pay.return.waiting.title")}>
              {order.status === "paid" ? t("pay.return.waiting.granting") : t("pay.return.waiting.text")}
            </Alert>
          )}
          {order ? (
            <p className="usage-scope-note">
              {t("pay.return.summary", { what, amount: formatCurrencyMinor(order.amountMinor, order.currency, locale), provider: order.provider === "payme" ? "Payme" : "Click" })}
              {order.environment === "test" ? ` ${t("pay.return.testMode")}` : ""}
            </p>
          ) : null}
          <div className="local-pay__buttons local-pay__return-actions">
            <Link className="account-link" href="/settings/plans">{t("pay.return.backToPlans")}</Link>
            {outcome !== "success" && order ? (
              <Button type="button" variant="ghost" onClick={() => window.location.reload()}>{t("pay.return.checkAgain")}</Button>
            ) : null}
          </div>
        </Panel>
      )}
    </>
  );
}
