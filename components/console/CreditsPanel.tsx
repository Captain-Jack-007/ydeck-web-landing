"use client";

import { useEffect, useState } from "react";
import { Alert, Panel, StatusBadge } from "@/components/account/ui";
import * as creditsApi from "@/src/api/credits";
import type { CreditLedgerItem, CreditPrice, CreditsOverview, CreditUsage } from "@/src/api/credits";
import { formatDateTime } from "@/src/lib/format";
import { useFeature } from "@/src/providers/features-provider";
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
  const enabled = useFeature("credits");
  const { workspace, hasPermission } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const canSeeUsage = hasPermission("credits.usage.read");

  const [overview, setOverview] = useState<CreditsOverview | null>(null);
  const [usage, setUsage] = useState<CreditUsage | null>(null);
  const [prices, setPrices] = useState<CreditPrice[]>([]);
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
        const [nextUsage, nextPrices, nextLedger] = await Promise.all([
          canSeeUsage
            ? creditsApi.getCreditUsage(workspaceId, { groupBy: "purpose" }, controller.signal).catch(() => null)
            : null,
          creditsApi.getCreditPrices(workspaceId, controller.signal).catch(() => []),
          canSeeUsage && next.mode === "enforce"
            ? creditsApi.getCreditLedger(workspaceId, { limit: 10 }, controller.signal).then((page) => page.items).catch(() => [])
            : [],
        ]);
        if (controller.signal.aborted) return;
        setOverview(next);
        setUsage(nextUsage);
        setPrices(nextPrices);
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
  const warning = creditsApi.creditWarningText(overview.warning);
  const usedShare = overview.allowance > 0
    ? Math.min(100, Math.max(0, ((overview.allowance - overview.balance) / overview.allowance) * 100))
    : 0;
  const paidPrices = prices.filter((price) => price.credits > 0);

  return (
    <Panel title="Credits" description="What Sales Agent's work costs in this workspace.">
      {audit ? (
        <Alert tone="info" title="Staff view: nothing is charged yet">
          Credits are being measured, not charged, and the workspace does not see this panel. The figures below
          are what the last 30 days would have cost.
        </Alert>
      ) : null}
      {warning ? (
        <Alert tone={overview.warning?.severity === "info" ? "info" : overview.warning?.severity === "critical" ? "danger" : "warning"}>
          {warning}
        </Alert>
      ) : null}

      <div className="usage-list">
        {!audit ? (
          <div className="usage-item">
            <div className="usage-item__body">
              <strong>Balance</strong>
              <small>
                {overview.balance.toLocaleString("en-US")} credits left
                {overview.allowance > 0 ? ` of ${overview.allowance.toLocaleString("en-US")} this period` : ""}
              </small>
              <span>
                {overview.billingPeriodEnd ? `The period ends ${formatDateTime(overview.billingPeriodEnd)}` : "No period end reported"}
                {overview.forecastDaysLeft != null ? ` · about ${overview.forecastDaysLeft} day${overview.forecastDaysLeft === 1 ? "" : "s"} left at the current rate` : ""}
              </span>
            </div>
            <StatusBadge tone={overview.balance <= 0 ? "danger" : "neutral"}>
              {overview.balance <= 0 ? "Used up" : `${overview.balance.toLocaleString("en-US")} left`}
            </StatusBadge>
            {overview.allowance > 0 ? (
              <span className="usage-meter" aria-label="Credits used this period">
                <span style={{ width: `${usedShare}%` }} />
              </span>
            ) : null}
          </div>
        ) : null}

        {canSeeUsage ? (
          rows.length > 0 ? rows.map((row) => (
            <div className="usage-item" key={row.purpose}>
              <div className="usage-item__body">
                <strong>{creditsApi.creditPurposeLabel(row.purpose)}</strong>
                <small>{row.count.toLocaleString("en-US")} in the last 30 days</small>
              </div>
              <StatusBadge tone="neutral">
                {wouldBe
                  ? `Would be ${row.credits.toLocaleString("en-US")} credit${row.credits === 1 ? "" : "s"}`
                  : `${row.credits.toLocaleString("en-US")} credit${row.credits === 1 ? "" : "s"}`}
              </StatusBadge>
            </div>
          )) : usage ? (
            <p className="usage-scope-note">Nothing was used in the last 30 days.</p>
          ) : null
        ) : (
          <p className="usage-scope-note">Ask a workspace owner, admin or member for the breakdown of what credits were used on.</p>
        )}

        {usage && rows.length > 0 ? (
          <p className="usage-scope-note">
            {wouldBe ? "Would have cost" : "Total"}: {usage.totals.credits.toLocaleString("en-US")} credit{usage.totals.credits === 1 ? "" : "s"} over the last 30 days.
          </p>
        ) : null}

        {paidPrices.length > 0 ? (
          <p className="usage-scope-note">
            Prices: {paidPrices.map((price) => (
              `${creditsApi.creditPurposeLabel(price.purpose).toLowerCase()} ${price.credits} credit${price.credits === 1 ? "" : "s"}`
              + (price.heavyCredits ? ` (${price.heavyCredits} for an unusually long one)` : "")
            )).join("; ")}. Everything else is free.
          </p>
        ) : null}

        {ledger.length > 0 ? (
          <>
            <p className="usage-scope-note"><strong>Recent activity</strong></p>
            {ledger.map((item) => (
              <div className="usage-item" key={item.id}>
                <div className="usage-item__body">
                  <strong>{creditsApi.ledgerEntryLabel(item)}</strong>
                  <small>{formatDateTime(item.createdAt)}</small>
                </div>
                <StatusBadge tone="neutral">
                  {item.amount > 0 ? "+" : ""}{item.amount.toLocaleString("en-US")}
                </StatusBadge>
              </div>
            ))}
          </>
        ) : null}
      </div>
    </Panel>
  );
}
