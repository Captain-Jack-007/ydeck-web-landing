"use client";

import { useEffect, useState } from "react";
import { Panel, SkeletonBlock, StatusBadge } from "@/components/account/ui";
import * as creditsApi from "@/src/api/credits";
import type { CreditTopUpPack } from "@/src/api/credits";
import { formatCurrencyMinor } from "@/src/lib/format";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Top-up packs: extra credits for when a plan's monthly credits run short. There
 * is no checkout yet, so each pack shows its credits, price and how long it
 * lasts, and the panel says how to get one. Nothing shows when the plan has no
 * top-ups or the server cannot list them: the plans above still stand.
 */
export function TopUpPacksPanel() {
  const { t, tn, locale } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const [packs, setPacks] = useState<CreditTopUpPack[] | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setPacks(null);
    creditsApi.getCreditPacks(workspaceId, controller.signal)
      .then((response) => { if (!controller.signal.aborted) setPacks(creditsApi.visiblePacks(response)); })
      .catch(() => { if (!controller.signal.aborted) setPacks([]); });
    return () => controller.abort();
  }, [workspaceId]);

  if (!workspaceId) return null;
  if (packs === null) {
    return (
      <Panel title={t("topups.title")} description={t("topups.description")}>
        <SkeletonBlock rows={1} />
      </Panel>
    );
  }
  if (packs.length === 0) return null;

  const number = (value: number) => value.toLocaleString("en-US").replaceAll(",", " ");
  return (
    <Panel title={t("topups.title")} description={t("topups.description")}>
      <div className="usage-list">
        {packs.map((pack) => (
          <div className="usage-item" key={pack.id}>
            <div className="usage-item__body">
              <strong>{tn("credits.amount", pack.credits, { count: number(pack.credits) })}</strong>
              <small>{tn("topups.validDays", pack.validDays, { count: number(pack.validDays) })}</small>
            </div>
            <StatusBadge tone="neutral">{formatCurrencyMinor(pack.priceMinor, pack.currency, locale)}</StatusBadge>
          </div>
        ))}
        <p className="usage-scope-note">{t("topups.howToBuy")}</p>
      </div>
    </Panel>
  );
}
