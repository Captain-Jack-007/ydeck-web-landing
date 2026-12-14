"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import { getSalesWorkflow, packageText, sectionHref, type SalesWorkflow } from "@/src/api/sales-operator/workflow";
import { useI18n } from "@/src/providers/i18n-provider";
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

  if (status !== "ready" || !workflow) {
    // An older server has no workflow yet, and a workspace may not have the agent:
    // the tool's other sections still work, so this says where to go instead.
    const notInstalled = status === "notInstalled";
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-agent" /></div>
          <b>{t(notInstalled ? "salesWorkflow.notInstalled.title" : "salesWorkflow.unavailable.title")}</b>
          <p>{t(notInstalled ? "salesWorkflow.notInstalled.text" : "salesWorkflow.unavailable.text")}</p>
          <Link className="btn" href={notInstalled ? "/agents" : "/sales-operator/channels"}>
            {t(notInstalled ? "salesWorkflow.notInstalled.action" : "salesWorkflow.unavailable.action")}
          </Link>
        </div>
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
                {step.state !== "done" ? (
                  <Link className={step.state === "current" ? "btn primary" : "btn"} href={sectionHref(step.section)} aria-label={t("salesWorkflow.open", { title })}>
                    {t("salesWorkflow.openShort")}
                  </Link>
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
              <Link className="pill warn" href={sectionHref("conversations")}>{tn("salesWorkflow.attention", attention)}</Link>
            </div>
          ) : null}
        </div>
        <ol className="so-workflow__stages">
          {workflow.stages.map((stage) => (
            <li key={stage.id} data-stage={stage.id} data-outcome={stage.outcome ?? undefined}>
              <Link href={sectionHref(stage.section)}>
                <b className="tnum">{stage.count}</b>
                <span>{packageText(stage.title, locale)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>

      {/* What waits on a person, as in the Desktop overview's Attention panel. */}
      <div className="card">
        <div className="card-h"><h2>{t("salesWorkflow.attentionCard.title")}</h2></div>
        <ul className="so-workflow__attention">
          <li data-attention="needs">
            <Link href={sectionHref("conversations")}>
              <b className="tnum">{workflow.attention.needsAttention}</b>
              <span>{t("salesWorkflow.attentionCard.needs")}</span>
            </Link>
          </li>
          <li data-attention="handoffs">
            <Link href={sectionHref("conversations")}>
              <b className="tnum">{workflow.attention.activeHandoffs}</b>
              <span>{t("salesWorkflow.attentionCard.handoffs")}</span>
            </Link>
          </li>
          <li data-attention="followups">
            <Link href={sectionHref("leads")}>
              <b className="tnum">{workflow.attention.followUpsWaiting}</b>
              <span>{t("salesWorkflow.attentionCard.followUps")}</span>
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}
