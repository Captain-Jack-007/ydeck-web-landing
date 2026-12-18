"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, KpiSkeleton, Loading } from "@/components/console/Skeleton";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { formatDuration, formatWhen, LANGUAGE_KEYS, ROLE_KEYS } from "@/components/voice-agent/words";
import { listVoiceCalls, type VoiceCallListItem } from "@/src/api/voice-agent";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/** Where Voice Agent stands: what is ready, what is left, and the latest calls. */
export function VoiceOverview() {
  const { t, locale } = useI18n();
  const { workspace, hasPermission } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const { status, load, error, reload } = useVoiceAgent();
  const [calls, setCalls] = useState<VoiceCallListItem[] | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    listVoiceCalls(workspaceId, { limit: 50 }, controller.signal)
      .then((result) => setCalls(result.calls))
      .catch(() => { if (!controller.signal.aborted) setCalls([]); });
    return () => controller.abort();
  }, [workspaceId]);

  if (load === "loading" && !status) {
    return <Loading label={t("common.loading")}><KpiSkeleton count={4} /><div style={{ height: 16 }} /><CardSkeleton rows={4} /></Loading>;
  }
  if (load === "error" || !status) {
    return (
      <div className="alert crit" role="alert">
        <Icon name="i-alert" />
        <div><b>{t("voice.unavailable.title")}</b><p>{error?.status === 404 ? t("voice.unavailable.server") : t("voice.unavailable.text")}</p></div>
        <button type="button" className="btn sm" onClick={reload}>{t("common.tryAgain")}</button>
      </div>
    );
  }

  const readyLanguages = status.browserTest.languages.filter((entry) => entry.speechReady);
  const canTest = hasPermission("voice.settings.manage");
  const list = calls ?? [];
  const tests = list.filter((call) => call.isTest).length;
  const totalSeconds = list.reduce((sum, call) => sum + call.durationSeconds, 0);
  const steps = [
    { done: status.companyKnowledge.available, title: t("voice.overview.step.knowledge"), text: status.companyKnowledge.available ? t("voice.overview.step.knowledge.done") : t("voice.overview.step.knowledge.todo"), href: "/voice-agent/knowledge" },
    { done: readyLanguages.length > 0, title: t("voice.overview.step.speech"), text: readyLanguages.length > 0 ? t("voice.overview.step.speech.done", { languages: readyLanguages.map((entry) => t(LANGUAGE_KEYS[entry.id])).join(", ") }) : t("voice.overview.step.speech.todo"), href: "/voice-agent/channels" },
    { done: tests > 0, title: t("voice.overview.step.test"), text: tests > 0 ? t("voice.overview.step.test.done") : t("voice.overview.step.test.todo"), href: "/voice-agent/test" },
    { done: status.canTakeCalls, title: t("voice.overview.step.phone"), text: t("voice.overview.step.phone.todo"), href: "/voice-agent/channels" },
  ];

  return (
    <div className="vc-overview">
      <section className="card vc-hero">
        <div className="vc-hero__mark" aria-hidden><Icon name="i-wave" size={28} /></div>
        <div className="vc-hero__text">
          <h2>{t("voice.overview.title")}</h2>
          <p>{t("voice.overview.text", { role: t(ROLE_KEYS[status.defaultRole]) })}</p>
        </div>
        {canTest ? (
          <div className="vc-hero__cta">
            <Link className="btn primary" href="/voice-agent/test"><Icon name="i-mic" />{t("voice.overview.tryCall")}</Link>
          </div>
        ) : null}
      </section>

      <div className="kpis vc-kpis">
        <div className="card kpi"><span className="lbl">{t("voice.overview.kpi.calls")}</span><span className="val tnum">{calls ? list.length : "—"}</span><span className="delta">{t("voice.overview.kpi.callsNote", { tests })}</span></div>
        <div className="card kpi"><span className="lbl">{t("voice.overview.kpi.talkTime")}</span><span className="val tnum">{calls ? formatDuration(totalSeconds) : "—"}</span><span className="delta">{t("voice.overview.kpi.talkTimeNote")}</span></div>
        <div className="card kpi"><span className="lbl">{t("voice.overview.kpi.languages")}</span><span className="val tnum">{readyLanguages.length}<small>/ {status.browserTest.languages.length}</small></span><span className="delta">{t("voice.overview.kpi.languagesNote")}</span></div>
        <div className="card kpi"><span className="lbl">{t("voice.overview.kpi.phone")}</span><span className="val">{status.canTakeCalls ? t("voice.overview.kpi.phoneOn") : t("voice.overview.kpi.phoneOff")}</span><span className="delta">{t("voice.overview.kpi.phoneNote")}</span></div>
      </div>

      <div className="cards-2 vc-overview__grid">
        <section className="card">
          <div className="card-h"><h2>{t("voice.overview.steps")}</h2><span className="sub">{t("voice.overview.stepsSub", { done: steps.filter((step) => step.done).length, total: steps.length })}</span></div>
          <ol className="vc-steps">
            {steps.map((step) => (
              <li key={step.title} className={step.done ? "done" : undefined}>
                <span className="vc-steps__mark" aria-hidden>{step.done ? <Icon name="i-check" size={14} /> : null}</span>
                <Link href={step.href} className="vc-steps__body">
                  <b>{step.title}</b>
                  <span>{step.text}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="card">
          <div className="card-h">
            <h2>{t("voice.overview.recent")}</h2>
            <span className="end"><Link className="link" href="/voice-agent/calls">{t("voice.overview.allCalls")}<Icon name="i-arrow" size={14} /></Link></span>
          </div>
          {calls === null ? <div className="card-b"><Loading label={t("common.loading")}><CardSkeleton rows={3} heading={false} /></Loading></div> : null}
          {calls && list.length === 0 ? (
            <div className="empty">
              <span className="empty-mark"><Icon name="i-phone" /></span>
              <b>{t("voice.calls.empty.title")}</b>
              <p>{t("voice.calls.empty.text")}</p>
            </div>
          ) : null}
          {list.length > 0 ? (
            <ul className="vc-recent">
              {list.slice(0, 5).map((call) => (
                <li key={call.id}>
                  <Link href={`/voice-agent/calls?call=${encodeURIComponent(call.id)}`}>
                    <span className="vc-recent__icon" aria-hidden><Icon name={call.isTest ? "i-mic" : "i-phone"} size={16} /></span>
                    <span className="vc-recent__body">
                      <b>{call.isTest ? t("voice.calls.browserTest") : call.callerNumber ?? t("voice.calls.unknownCaller")}</b>
                      <span>{call.firstWords ?? t(ROLE_KEYS[call.roleId])}</span>
                    </span>
                    <span className="vc-recent__meta tnum">{formatWhen(call.startedAt, locale)}<br />{formatDuration(call.durationSeconds)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </div>
  );
}
