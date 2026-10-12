"use client";

import { useEffect, useState } from "react";
import { Alert, Panel, StatusBadge } from "@/components/account/ui";
import * as creditsApi from "@/src/api/credits";
import type { CreditLedgerItem, CreditsOverview, CreditUsage } from "@/src/api/credits";
import { formatDateTime } from "@/src/lib/format";
import { useFeature } from "@/src/providers/features-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Credits on the Billing page. Read-only: the server has no top-up or settings
 * routes yet, so there is nothing here to press.
 *
 * Who sees it is decided by `creditsPanelVisible`: customers only once they are
 * actually charged (`enforce`), and in `audit` mode YDeck staff alone. A
 * workspace owner never sees would-be figures, which read as a bill.
 *
 * What is shown:
 *
 *  - In `audit` mode usage is what the work would have cost, and every figure
 *    says so; the balance and the ledger are left out because both are empty by
 *    design and would read as "you have no credits".
 *  - Viewers hold `credits.read` only. They get the balance and no breakdown,
 *    and the usage routes are not even called for them.
 *  - The panel never gets in the way of Billing. If credits cannot be loaded it
 *    renders nothing, and it renders nothing while it is still finding out
 *    whether this person may see it: a loading box that then vanishes would
 *    tell an owner there is something here they are not being shown.
 */
export function CreditsPanel() {
  const { t, tn, locale } = useI18n();
  const enabled = useFeature("credits");
  const { workspace, hasPermission } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const canSeeUsage = hasPermission("credits.usage.read");

  const [overview, setOverview] = useState<CreditsOverview | null>(null);
  const [usage, setUsage] = useState<CreditUsage | null>(null);
  const [ledger, setLedger] = useState<CreditLedgerItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "hidden">("loading");

  useEffect(() => {
    if (!enabled || !workspaceId) return;
    const controller = new AbortController();
    setStatus("loading");
    void (async () => {
      try {
        const next = await creditsApi.getCreditsOverview(workspaceId, controller.signal);
        if (!creditsApi.creditsPanelVisible(next)) {
          // Nothing else is fetched for someone who will not be shown it.
          if (!controller.signal.aborted) setStatus("hidden");
          return;
        }
        // Each of the rest may fail on its own; the balance is still worth showing.
        const [nextUsage, nextLedger] = await Promise.all([
          canSeeUsage
            ? creditsApi.getCreditUsage(workspaceId, { groupBy: "purpose" }, controller.signal).catch(() => null)
            : null,
          canSeeUsage && next.mode === "enforce"
            ? creditsApi.getCreditLedger(workspaceId, { limit: 10 }, controller.signal).then((page) => page.items).catch(() => [])
            : [],
        ]);
        if (controller.signal.aborted) return;
        setOverview(next);
        setUsage(nextUsage);
        setLedger(nextLedger);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("hidden");
      }
    })();
    return () => controller.abort();
  }, [canSeeUsage, enabled, workspaceId]);

  if (!enabled || !workspaceId || status !== "ready" || !overview) return null;

  const audit = overview.mode === "audit";
  const rows = creditsApi.usageByPurpose(usage);
  const wouldBe = usage?.basis === "would_be";
  const warning = creditsApi.creditWarningKey(overview.warning);
  const usedShare = overview.allowance > 0
    ? Math.min(100, Math.max(0, ((overview.allowance - overview.balance) / overview.allowance) * 100))
    : 0;
  const number = (value: number) => value.toLocaleString("en-US").replaceAll(",", "\u00a0");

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
            {overview.allowance > 0 ? (
              <span className="usage-meter" aria-label={t("credits.usedMeter")}>
                <span style={{ width: `${usedShare}%` }} />
              </span>
            ) : null}
          </div>
        ) : null}

        {canSeeUsage ? (
          rows.length > 0 ? rows.map((row) => (
            <div className="usage-item" key={row.purpose}>
              <div className="usage-item__body">
                <strong>{t(creditsApi.creditPurposeKey(row.purpose))}</strong>
                <small>{t("credits.last30", { count: number(row.count) })}</small>
              </div>
              <StatusBadge tone="neutral">{tn(wouldBe ? "credits.wouldBe" : "credits.amount", row.credits)}</StatusBadge>
            </div>
          )) : usage ? (
            <p className="usage-scope-note">{t("credits.nothingUsed")}</p>
          ) : null
        ) : (
          <p className="usage-scope-note">{t("credits.askForBreakdown")}</p>
        )}

        {usage && rows.length > 0 ? (
          <p className="usage-scope-note">
            {t(wouldBe ? "credits.total.wouldBe" : "credits.total.charged", { credits: tn("credits.amount", usage.totals.credits) })}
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
      </div>
    </Panel>
  );
}
