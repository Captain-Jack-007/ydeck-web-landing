"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import {
  getSalesAgentRuntime,
  getSalesAgentRuntimeReadiness,
  resumeSalesAgentRuntime,
  salesAgentRunView,
  startRefusalIssues,
  startSalesAgentRuntime,
  type SalesAgentRuntime,
  type SalesAgentRuntimeReadiness,
} from "@/src/api/sales-operator/runtime";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Says when Sales Agent is not running, and starts it.
 *
 * A channel's automated replies switch can be on while the agent itself was
 * never started. Customer messages then arrive and get no answer, with nothing
 * on the page saying why. This notice shows only in that state.
 */
export function SalesAgentRunNotice({ hasChannel }: { hasChannel: boolean }) {
  const { t } = useI18n();
  const { workspace, hasPermission } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const canManage = hasPermission("sales_operator.manage");
  const [runtime, setRuntime] = useState<SalesAgentRuntime | null>(null);
  const [readiness, setReadiness] = useState<SalesAgentRuntimeReadiness | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorIssues, setErrorIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!workspaceId || !hasChannel) return;
    try {
      const [nextRuntime, nextReadiness] = await Promise.all([
        getSalesAgentRuntime(workspaceId, signal),
        getSalesAgentRuntimeReadiness(workspaceId, signal).catch(() => null),
      ]);
      if (signal?.aborted) return;
      setRuntime(nextRuntime);
      setReadiness(nextReadiness);
    } catch {
      // No runtime answer: say nothing rather than guess.
      if (!signal?.aborted) setRuntime(null);
    }
  }, [workspaceId, hasChannel]);

  useEffect(() => {
    setRuntime(null);
    setReadiness(null);
    setErrorCode(null);
    setErrorIssues([]);
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const view = salesAgentRunView({ runtime, readiness, errorCode, errorIssues });
  if (view.kind === "hidden" || !workspaceId) return null;

  const run = async () => {
    setBusy(true);
    setErrorCode(null);
    setErrorIssues([]);
    try {
      setRuntime(await (view.kind === "resume" ? resumeSalesAgentRuntime(workspaceId) : startSalesAgentRuntime(workspaceId)));
    } catch (error) {
      setErrorCode(error instanceof YDeckApiError ? error.code : "UNKNOWN");
      setErrorIssues(error instanceof YDeckApiError ? startRefusalIssues(error.details) : []);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const resume = view.kind === "resume";
  return (
    <div className="alert warn" role="status" data-sales-agent-run={view.kind}>
      <Icon name="i-alert" />
      <div>
        <b>{t(resume ? "salesAgentRun.paused.title" : "salesAgentRun.stopped.title")}</b>
        <p>{t(resume ? "salesAgentRun.paused.text" : "salesAgentRun.stopped.text")}</p>
        {view.blockers.length > 0 ? (
          <>
            <p>{t("salesAgentRun.blockers")}</p>
            <ul>
              {view.blockers.map((blocker) => (
                <li key={blocker.label}>
                  {blocker.href ? <Link className="link" href={blocker.href}>{t(blocker.label)}</Link> : t(blocker.label)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {view.error ? <p role="alert"><b>{t(view.error)}</b></p> : null}
        {errorCode && (view.error === "salesAgentRun.error.generic" || (view.error === "salesAgentRun.error.incomplete" && view.blockers.length === 0)) ? (
          <small className="muted">{t("channels.error.code")}: {errorCode.toLowerCase()}</small>
        ) : null}
        {!canManage ? <small className="muted">{t("salesAgentRun.member")}</small> : null}
      </div>
      <div className="end">
        <button className="btn primary sm" type="button" disabled={!canManage || busy} onClick={() => void run()}>
          {t(resume ? "salesAgentRun.resume" : "salesAgentRun.start")}
        </button>
      </div>
    </div>
  );
}
