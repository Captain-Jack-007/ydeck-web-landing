"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Button, EmptyState, Panel, SkeletonBlock, StatusBadge } from "@/components/account/ui";
import * as creditsApi from "@/src/api/credits";
import type { CreditLedgerItem, CreditPrice, CreditsOverview, CreditUsage } from "@/src/api/credits";
import { formatDateTime } from "@/src/lib/format";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Credits: the usage part of Billing. YDeck charges for what agents do, from a
 * monthly allowance of credits, so this is where a workspace sees what it has
 * and what used it. Read-only: the server has no top-up or settings routes yet.
 *
 * Every workspace sees the panel and the price list. The figures (balance,
 * usage, recent activity) follow `creditsPanelVisible`: customers see them once
 * they are actually charged (`enforce`); in `audit` mode YDeck staff alone see
 * them, marked as would-be. A workspace owner never sees would-be figures,
 * which read as a bill. Until then the panel says that charging has not
 * started, with no number.
 *
 *  - Viewers hold `credits.read` only. They get the balance and no breakdown,
 *    and the usage routes are not even called for them.
 *  - Each part loads on its own: a failed usage or price call leaves the rest.
 */
export function CreditsPanel() {
  const { t, tn, locale } = useI18n();
  const { workspace, hasPermission } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const canSeeUsage = hasPermission("credits.usage.read");

  const [overview, setOverview] = useState<CreditsOverview | null>(null);
  const [usage, setUsage] = useState<CreditUsage | null>(null);
  const [ledger, setLedger] = useState<CreditLedgerItem[]>([]);
  const [prices, setPrices] = useState<CreditPrice[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setStatus("loading");
    void (async () => {
      try {
        const [next, nextPrices] = await Promise.all([
          creditsApi.getCreditsOverview(workspaceId, controller.signal),
          creditsApi.getCreditPrices(workspaceId, controller.signal).catch(() => [] as CreditPrice[]),
        ]);
        const figures = creditsApi.creditsPanelVisible(next);
        // Nothing else is fetched for someone who will not be shown it.
        const [nextUsage, nextLedger] = await Promise.all([
          figures && canSeeUsage
            ? creditsApi.getCreditUsage(workspaceId, { groupBy: "purpose" }, controller.signal).catch(() => null)
            : null,
          figures && canSeeUsage && next.mode === "enforce"
            ? creditsApi.getCreditLedger(workspaceId, { limit: 10 }, controller.signal).then((page) => page.items).catch(() => [])
            : [],
        ]);
        if (controller.signal.aborted) return;
        setOverview(next);
        setPrices(creditsApi.chargedPrices(nextPrices));
        setUsage(nextUsage);
        setLedger(nextLedger);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    })();
    return () => controller.abort();
  }, [attempt, canSeeUsage, workspaceId]);

  if (!workspaceId) return null;

  const number = (value: number) => value.toLocaleString("en-US").replaceAll(",", " ");
  const credits = (value: number) => tn("credits.amount", value, { count: number(value) });

  const priceList = prices.length > 0 ? (
    <div className="credits-prices">
      <p className="usage-scope-note"><strong>{t("credits.prices.title")}</strong></p>
      {prices.map((price) => (
        <div className="usage-item" key={price.purpose}>
          <div className="usage-item__body">
            <strong>{t(creditsApi.creditPurposeKey(price.purpose))}</strong>
            {price.tokensPerCredit && !creditsApi.PER_PART_PURPOSES.includes(price.purpose) ? (
              <small>{t("credits.prices.byUsage")}</small>
            ) : !price.tokensPerCredit && price.heavyCredits != null && price.heavyCredits > price.credits ? (
              <small>{t("credits.prices.heavy", { credits: credits(price.heavyCredits) })}</small>
            ) : null}
            {creditsApi.PER_PART_PURPOSES.includes(price.purpose) ? (
              <small>{t("credits.prices.perPart")}</small>
            ) : null}
          </div>
          <StatusBadge tone="neutral">
            {price.tokensPerCredit ? t("credits.prices.about", { credits: credits(price.credits) }) : credits(price.credits)}
          </StatusBadge>
        </div>
      ))}
      <p className="usage-scope-note">{t("credits.prices.free")}</p>
    </div>
  ) : null;

  if (status === "loading") {
    return (
      <Panel title={t("credits.title")} description={t("credits.description")}>
        <SkeletonBlock rows={3} />
      </Panel>
    );
  }

  if (status === "error" || !overview) {
    return (
      <Panel title={t("credits.title")} description={t("credits.description")}>
        <EmptyState
          title={t("credits.error.title")}
          action={<Button type="button" variant="secondary" onClick={retry}>{t("common.tryAgain")}</Button>}
        >
          {t("credits.error.text")}
        </EmptyState>
      </Panel>
    );
  }

  if (!creditsApi.creditsPanelVisible(overview)) {
    return (
      <Panel title={t("credits.title")} description={t("credits.description")}>
        <div className="usage-list">
          <div className="usage-item">
            <div className="usage-item__body">
              <strong>{t("credits.notStarted.title")}</strong>
              <small>{t("credits.notStarted.text")}</small>
            </div>
            <StatusBadge tone="neutral">{t("credits.notStarted.badge")}</StatusBadge>
          </div>
          {priceList}
        </div>
      </Panel>
    );
  }

  const audit = overview.mode === "audit";
  const rows = creditsApi.usageByPurpose(usage);
  const wouldBe = usage?.basis === "would_be";
  const warning = creditsApi.creditWarningKey(overview.warning);
  const meter = creditsApi.creditsMeter(overview);

  return (
    <Panel title={t("credits.title")} description={t("credits.description")}>
      {audit ? <Alert tone="info" title={t("credits.audit.title")}>{t("credits.audit.text")}</Alert> : null}
      {warning ? (
        <Alert tone={overview.warning?.severity === "info" ? "info" : overview.warning?.severity === "critical" ? "danger" : "warning"}>
          {t(warning)}
        </Alert>
      ) : null}

      <div className="usage-list">
        {!audit ? (
          <div className="usage-item">
            <div className="usage-item__body">
              <strong>{t("credits.balance")}</strong>
              <small>
                {overview.allowance > 0
                  ? t("credits.balance.leftOf", { balance: number(overview.balance), allowance: number(overview.allowance) })
                  : t("credits.balance.left", { balance: number(overview.balance) })}
              </small>
              <span>
                {overview.billingPeriodEnd ? t("credits.period.ends", { time: formatDateTime(overview.billingPeriodEnd, locale) }) : t("credits.period.none")}
                {overview.forecastDaysLeft != null ? ` · ${tn("credits.forecast", Math.round(overview.forecastDaysLeft))}` : ""}
              </span>
            </div>
            <StatusBadge tone={overview.balance <= 0 ? "danger" : "neutral"}>
              {overview.balance <= 0 ? t("credits.usedUp") : t("credits.left", { balance: number(overview.balance) })}
            </StatusBadge>
            {meter ? (
              <span className="usage-meter" aria-label={t("credits.usedMeter")}>
                <span style={{ width: `${Math.min(100, (meter.used / meter.limit) * 100)}%` }} />
              </span>
            ) : null}
          </div>
        ) : null}

        {canSeeUsage ? (
          <>
            <p className="usage-scope-note"><strong>{t("credits.used.title")}</strong></p>
            {rows.length > 0 ? rows.map((row) => (
              <div className="usage-item" key={row.purpose}>
                <div className="usage-item__body">
                  <strong>{t(creditsApi.creditPurposeKey(row.purpose))}</strong>
                  <small>{t("credits.last30", { count: number(row.count) })}</small>
                </div>
                <StatusBadge tone="neutral">{wouldBe ? tn("credits.wouldBe", row.credits, { count: number(row.credits) }) : credits(row.credits)}</StatusBadge>
              </div>
            )) : usage ? (
              <p className="usage-scope-note">{t("credits.nothingUsed")}</p>
            ) : null}
          </>
        ) : (
          <p className="usage-scope-note">{t("credits.askForBreakdown")}</p>
        )}

        {usage && rows.length > 0 ? (
          <p className="usage-scope-note">
            {t(wouldBe ? "credits.total.wouldBe" : "credits.total.charged", { credits: credits(usage.totals.credits) })}
          </p>
        ) : null}

        {ledger.length > 0 ? (
          <>
            <p className="usage-scope-note"><strong>{t("credits.recent")}</strong></p>
            {ledger.map((item) => (
              <div className="usage-item" key={item.id}>
                <div className="usage-item__body">
                  <strong>{t(creditsApi.ledgerEntryKey(item))}</strong>
                  <small>{formatDateTime(item.createdAt, locale)}</small>
                </div>
                <StatusBadge tone="neutral">
                  {item.amount > 0 ? "+" : ""}{number(item.amount)}
                </StatusBadge>
              </div>
            ))}
          </>
        ) : null}

        {priceList}
      </div>
    </Panel>
  );
}
