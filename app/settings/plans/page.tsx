"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, EmptyState, Panel, SettingsHeader, SkeletonBlock, StatusBadge, WorkspaceRequiredState } from "@/components/account/ui";
import { BillingTabs } from "@/components/console/SectionTabs";
import { getHumanErrorMessage } from "@/src/api/client";
import { formatCurrencyMinor, formatDate } from "@/src/lib/format";
import { planLines, planListPrice } from "@/src/lib/plan-credits";
import { TopUpPacksPanel } from "@/components/console/TopUpPacksPanel";
import { LocalPayButtons } from "@/components/console/LocalPayButtons";
import { localPaymentsOf } from "@/src/api/billing";
import { useBilling } from "@/src/providers/billing-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

export default function PlansPage() {
  const { workspace } = useWorkspace();
  const { t, tn, locale } = useI18n();
  const number = (value: number) => value.toLocaleString("en-US").replaceAll(",", "\u00a0");
  const { plans, plansStatus, plansError, checkout, summary, summaryStatus, refreshBilling, refreshPlans } = useBilling();
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Payme and Click: offered for credit plans priced in som, when the server takes them and this person may pay.
  const local = localPaymentsOf(summary);

  function formatWords(value: string) {
    return value.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function formatPurchaseMode(value: string) {
    if (value === "contact_sales") return t("plans.purchaseMode.contactSales");
    if (value === "self_service") return t("plans.purchaseMode.selfService");
    if (value === "free") return t("plans.purchaseMode.free");
    return formatWords(value);
  }

  return (
    <>
      <SettingsHeader
        title={t("nav.billing")}
        description={t("billing.description")}
      />
      <BillingTabs />
      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
      {!workspace ? (
        <WorkspaceRequiredState
          title={t("plans.noWorkspace.title")}
          description={t("plans.noWorkspace.text")}
        />
      ) : (
      <Panel title={t("plans.title")} description={t("plans.description")}>
        {plansStatus === "loading" || plansStatus === "idle" ? (
          <SkeletonBlock rows={4} />
        ) : plansStatus === "error" ? (
          <EmptyState
            title={t("plans.error.title")}
            action={<Button type="button" variant="secondary" onClick={() => void refreshPlans()}>{t("plans.error.retry")}</Button>}
          >
            {plansError ?? t("plans.error.text")}
          </EmptyState>
        ) : plans.length === 0 ? (
          <EmptyState title={t("plans.empty.title")}>
            {t("plans.empty.text")}
          </EmptyState>
        ) : (
          <div className="plan-grid">
            {plans.map((plan) => {
              const offers = (plan.offers ?? []).filter(
                (item) => item.billingInterval === "monthly" || item.billingInterval === "annual",
              );
              const current = summary?.subscription?.planKey === plan.key;
              const listPrice = offers.length ? null : planListPrice(plan);
              const payLocally = Boolean(listPrice && listPrice.currency === "UZS" && listPrice.amountMinor > 0 && local.canPay && plan.purchaseMode !== "free");
              const paidUntil = current && local.prepaid?.active ? local.prepaid.paidUntil : null;
              const entitlementDetails = planLines(plan).map((line) => (
                "plural" in line ? tn(line.plural, line.count, { count: number(line.count) }) : t(line.key)
              ));
              return (
                <article className={`plan-card${current ? " plan-card--current" : ""}`} key={plan.key} aria-current={current ? "true" : undefined}>
                  <div className="plan-card__header">
                    <div>
                      <h3>{plan.name ?? plan.planName ?? plan.key}</h3>
                      <small className="account-meta">{plan.label ?? formatPurchaseMode(plan.purchaseMode)}</small>
                    </div>
                    <StatusBadge tone={current ? "success" : plan.purchaseMode === "contact_sales" ? "warning" : "neutral"}>
                      {current ? t("billing.plan.current") : formatPurchaseMode(plan.purchaseMode)}
                    </StatusBadge>
                  </div>
                  {offers.length ? (
                    <div className="plan-offers">
                      {offers.map((offer) => (
                        <div key={`${plan.key}-${offer.billingInterval}`}>
                          <strong>{formatCurrencyMinor(offer.amountMinor, offer.currency, locale)}</strong>
                          <small>{offer.label ?? (offer.billingInterval === "annual" ? t("plans.offer.perYear") : t("plans.offer.perMonth"))}</small>
                        </div>
                      ))}
                    </div>
                  ) : listPrice ? (
                    <div className="plan-offers">
                      <div>
                        <strong>{formatCurrencyMinor(listPrice.amountMinor, listPrice.currency, locale)}</strong>
                        <small>{t("plans.offer.perMonth")}</small>
                      </div>
                    </div>
                  ) : (
                    <div className="plan-price">{plan.purchaseMode === "free" ? t("plans.price.free") : t("plans.price.custom")}</div>
                  )}
                  {entitlementDetails.length ? (
                    <ul className="plan-entitlements">
                      {entitlementDetails.map((entitlement, entitlementIndex) => (
                        <li key={`${entitlement}-${entitlementIndex}`}>{entitlement}</li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="plan-card__actions">
                    {!current && plan.purchaseMode === "self_service" && summary?.availableActions?.canCheckout
                      ? offers.map((offer) => {
                          const actionKey = `${plan.key}:${offer.billingInterval}`;
                          return (
                            <Button
                              key={actionKey}
                              loading={busyPlan === actionKey}
                              type="button"
                              variant="secondary"
                              disabled={busyPlan !== null}
                              onClick={async () => {
                                setBusyPlan(actionKey);
                                setActionError(null);
                                try {
                                  await checkout(plan.key, offer.billingInterval === "annual" ? "annual" : "monthly");
                                } catch (checkoutError) {
                                  setActionError(getHumanErrorMessage(checkoutError));
                                } finally {
                                  setBusyPlan(null);
                                }
                              }}
                            >
                              {offer.billingInterval === "annual"
                                ? t("plans.choose.annual")
                                : offer.billingInterval === "monthly"
                                  ? t("plans.choose.monthly")
                                  : t("plans.choose.other", { interval: offer.billingInterval })}
                            </Button>
                          );
                        })
                      : null}
                    {!current && plan.purchaseMode === "self_service" && !summary?.availableActions?.canCheckout ? (
                      summaryStatus === "loading" || summaryStatus === "idle" ? (
                        <span className="account-meta">{t("plans.permissions.checking")}</span>
                      ) : summaryStatus === "error" ? (
                        <div className="plan-card__recovery">
                          <span className="account-meta">{t("plans.permissions.unavailable")}</span>
                          <Button type="button" variant="ghost" onClick={() => void refreshBilling()}>{t("plans.permissions.retry")}</Button>
                        </div>
                      ) : summary?.availableActions?.canOpenPortal ? (
                        <Link className="account-link" href="/settings/billing">{t("plans.permissions.usePortal")}</Link>
                      ) : (
                        <span className="account-meta">{t("plans.permissions.cannotCheckout")}</span>
                      )
                    ) : null}
                    {payLocally ? (
                      <>
                        {paidUntil ? <span className="account-meta">{t("pay.plan.paidUntil", { date: formatDate(paidUntil, locale) })}</span> : null}
                        <LocalPayButtons item={{ kind: "plan", planKey: plan.key }} providers={local.providers} />
                        <small className="account-meta">{current ? t("pay.plan.renewNote") : t("pay.plan.note")}</small>
                      </>
                    ) : null}
                    {!current && plan.purchaseMode === "contact_sales" && !payLocally ? (
                      <span className="account-meta">{t("plans.contactSales.note")}</span>
                    ) : null}
                    {current && !payLocally ? <span className="account-meta">{t("plans.current.note")}</span> : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Panel>
      )}
      {workspace ? <TopUpPacksPanel /> : null}
    </>
  );
}
