"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import { getSalesWorkflow, packageText, sectionHref, stepHref, type SalesWorkflow } from "@/src/api/sales-operator/workflow";
import { SalesAgentNotAddedRow } from "@/components/sales-operator/AddSalesAgent";
import { featureForPath } from "@/src/lib/features";
import { useFeatures } from "@/src/providers/features-provider";
import { isSalesAgentNotAdded } from "@/src/lib/agent-status";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * The Sales Agent tool's first section: where the work stands, from setup to a
 * won or lost deal.
 *
 * The steps, their order and their titles come from the agent's own package,
 * and the progress from the server, computed on request. This page only draws
 * them and links each one to the section where it is done.
 */
export function SalesWorkflowView() {
  const { workspace } = useWorkspace();
  const { t, tn, locale } = useI18n();
  const features = useFeatures();
  // A section whose page is switched off in this deployment answers with a bare
  // "not found". Link only to sections that exist here.
  const openableHref = (href: string) => {
    const feature = featureForPath(href);
    return feature === null || features[feature];
  };
  const openable = (section: string) => openableHref(sectionHref(section));
  const sectionLink = (section: string, children: React.ReactNode, className?: string) => (openable(section)
    ? <Link className={className} href={sectionHref(section)}>{children}</Link>
    : <span className={className}>{children}</span>);
  // The channels route is the authority on whether the agent is added; the
  // workflow route may not exist yet on an older server.
  const { status: channelsStatus, error: channelsError } = useSalesOperatorChannels();
  const agentNotAdded = channelsStatus === "error" && isSalesAgentNotAdded(channelsError?.code);
  const workspaceId = workspace?.id ?? null;
  const [workflow, setWorkflow] = useState<SalesWorkflow | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "notInstalled" | "unavailable">("loading");

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!workspaceId) return;
    try {
      const result = await getSalesWorkflow(workspaceId, signal);
      setWorkflow(result);
      setStatus(result ? "ready" : "unavailable");
    } catch (error) {
      if (signal?.aborted) return;
      if (error instanceof YDeckApiError && error.code === "SALES_OPERATOR_NOT_INSTALLED") setStatus("notInstalled");
      else setStatus("unavailable");
    }
  }, [workspaceId]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (status === "loading") return <div className="card so-workflow" aria-busy="true" aria-label={t("salesWorkflow.loading")} />;

  // A workspace without the agent gets the one action that fixes it: add it here.
  if (agentNotAdded || status === "notInstalled") return <SalesAgentNotAddedRow />;

  if (status !== "ready" || !workflow) {
    // An older server has no workflow yet; the other sections still work.
    return (
      <div className="card so-next">
        <span className="so-next__mark" aria-hidden><Icon name="i-chan" /></span>
        <div className="so-next__copy">
          <h2>{t("salesWorkflow.unavailable.title")}</h2>
          <p>{t("salesWorkflow.unavailable.text")}</p>
        </div>
        <Link className="btn primary" href="/sales-operator/channels">{t("salesWorkflow.unavailable.action")}</Link>
      </div>
    );
  }

  const remaining = workflow.setupTotal - workflow.setupDone;
  const attention = workflow.attention.needsAttention;

  return (
    <div className="so-workflow">
      <div className="card">
        <div className="card-h">
          <h2>{t("salesWorkflow.setup.title")}</h2>
          <span className="sub">{remaining === 0 ? t("salesWorkflow.setup.done") : tn("salesWorkflow.setup.left", remaining)}</span>
        </div>
        <ol className="readiness__steps">
          {workflow.setup.map((step, index) => {
            const title = packageText(step.title, locale);
            return (
              <li key={step.id} className={step.state === "done" ? "done" : step.state === "current" ? "current" : ""} data-step={step.id}>
                <span className="readiness__num" aria-hidden>
                  {step.state === "done" ? <Icon name="i-check" size={14} /> : index + 1}
                </span>
                <div className="readiness__body">
                  <b>{title}</b>
                  <p>{t(step.state === "done" ? "salesWorkflow.step.done" : step.state === "current" ? "salesWorkflow.step.current" : "salesWorkflow.step.todo")}</p>
                </div>
                {step.state !== "done" && openableHref(stepHref(step)) ? (
                  <Link className={step.state === "current" ? "btn primary" : "btn"} href={stepHref(step)} aria-label={t("salesWorkflow.open", { title })}>
                    {t("salesWorkflow.openShort")}
                  </Link>
                ) : step.state !== "done" ? (
                  <span className="muted" style={{ fontSize: 13 }}>{t("salesWorkflow.step.notHere")}</span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="card">
        <div className="card-h">
          <h2>{t("salesWorkflow.pipeline.title")}</h2>
          <span className="sub">{tn("salesWorkflow.pipeline.open", workflow.openItems)}</span>
          {attention > 0 ? (
            <div className="end">
              {sectionLink("conversations", tn("salesWorkflow.attention", attention), "pill warn")}
            </div>
          ) : null}
        </div>
        <ol className="so-workflow__stages">
          {workflow.stages.map((stage) => (
            <li key={stage.id} data-stage={stage.id} data-outcome={stage.outcome ?? undefined}>
              {sectionLink(stage.section, <>
                <b className="tnum">{stage.count}</b>
                <span>{packageText(stage.title, locale)}</span>
              </>, "so-workflow__tile")}
            </li>
          ))}
        </ol>
      </div>

      {/* What waits on a person, as in the Desktop overview's Attention panel. */}
      <div className="card">
        <div className="card-h"><h2>{t("salesWorkflow.attentionCard.title")}</h2></div>
        <ul className="so-workflow__attention">
          <li data-attention="needs">
            {sectionLink("conversations", <>
              <b className="tnum">{workflow.attention.needsAttention}</b>
              <span>{t("salesWorkflow.attentionCard.needs")}</span>
            </>, "so-workflow__tile")}
          </li>
          <li data-attention="handoffs">
            {sectionLink("conversations", <>
              <b className="tnum">{workflow.attention.activeHandoffs}</b>
              <span>{t("salesWorkflow.attentionCard.handoffs")}</span>
            </>, "so-workflow__tile")}
          </li>
          <li data-attention="followups">
            {sectionLink("leads", <>
              <b className="tnum">{workflow.attention.followUpsWaiting}</b>
              <span>{t("salesWorkflow.attentionCard.followUps")}</span>
            </>, "so-workflow__tile")}
          </li>
        </ul>
      </div>
    </div>
  );
}
