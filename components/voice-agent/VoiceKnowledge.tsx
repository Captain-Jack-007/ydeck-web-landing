"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { listKnowledgeFacts, listKnowledgeSources, type KnowledgeFact, type KnowledgeSource } from "@/src/api/sales-operator/knowledge";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

type View = { load: "loading" | "ready" | "none"; sources: KnowledgeSource[]; facts: KnowledgeFact[] };

/**
 * The company knowledge Voice Agent answers from. It is the workspace's one shared body of knowledge, taught
 * through Sales Agent today, so this page shows what is there and sends editing to the one place it lives.
 */
export function VoiceKnowledge() {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const { status } = useVoiceAgent();
  const [view, setView] = useState<View>({ load: "loading", sources: [], facts: [] });

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    Promise.all([listKnowledgeSources(workspaceId, controller.signal), listKnowledgeFacts(workspaceId, controller.signal)])
      .then(([sources, facts]) => setView({ load: "ready", sources, facts }))
      .catch(() => { if (!controller.signal.aborted) setView({ load: "none", sources: [], facts: [] }); });
    return () => controller.abort();
  }, [workspaceId]);

  if (view.load === "loading") return <Loading label={t("common.loading")}><CardSkeleton rows={5} /></Loading>;

  const active = view.sources.filter((source) => source.activeState !== "archived" && source.state !== "disabled");
  const approved = view.facts.filter((fact) => fact.status === "approved");
  const waiting = view.facts.filter((fact) => fact.status === "proposed");
  const hasKnowledge = (status?.companyKnowledge.available ?? false) || active.length > 0;

  return (
    <>
      <section className="card vc-shared">
        <div className="card-b">
          <span className="vc-shared__mark" aria-hidden><Icon name="i-book" size={20} /></span>
          <div>
            <b>{t("voice.knowledge.shared.title")}</b>
            <p>{t("voice.knowledge.shared.text")}</p>
          </div>
          <Link className="btn" href="/sales-operator/knowledge">{t("voice.knowledge.manage")}<Icon name="i-arrow" size={14} /></Link>
        </div>
      </section>

      {!hasKnowledge ? (
        <section className="card">
          <div className="empty">
            <span className="empty-mark"><Icon name="i-book" /></span>
            <b>{t("voice.knowledge.empty.title")}</b>
            <p>{t("voice.knowledge.empty.text")}</p>
            <Link className="btn primary" href="/sales-operator/knowledge">{t("voice.knowledge.add")}</Link>
          </div>
        </section>
      ) : (
        <>
          <div className="kpis vc-kpis vc-kpis--3">
            <div className="card kpi"><span className="lbl">{t("voice.knowledge.kpi.sources")}</span><span className="val tnum">{active.length}</span></div>
            <div className="card kpi"><span className="lbl">{t("voice.knowledge.kpi.facts")}</span><span className="val tnum">{approved.length}</span></div>
            <div className="card kpi"><span className="lbl">{t("voice.knowledge.kpi.waiting")}</span><span className="val tnum">{waiting.length}</span>{waiting.length > 0 ? <Link className="delta" href="/sales-operator/knowledge">{t("voice.knowledge.review")}</Link> : null}</div>
          </div>
          <div className="cards-2">
            <section className="card">
              <div className="card-h"><h2>{t("voice.knowledge.sources")}</h2></div>
              <ul className="vc-list">
                {active.slice(0, 12).map((source) => (
                  <li key={source.id}>
                    <Icon name="i-book" size={16} />
                    <span className="vc-list__title">{source.title}</span>
                    <span className={`pill ${source.state === "ready" ? "ok" : source.state === "failed" ? "crit" : "idle"}`}>{t(source.state === "ready" ? "voice.knowledge.state.ready" : source.state === "failed" ? "voice.knowledge.state.failed" : "voice.knowledge.state.working")}</span>
                  </li>
                ))}
                {active.length === 0 ? <li className="muted">{t("voice.knowledge.noSources")}</li> : null}
              </ul>
            </section>
            <section className="card">
              <div className="card-h"><h2>{t("voice.knowledge.facts")}</h2><span className="sub">{t("voice.knowledge.factsSub")}</span></div>
              <ul className="vc-list vc-facts">
                {approved.slice(0, 12).map((fact) => (
                  <li key={fact.id}><span className="vc-list__key">{fact.key.replace(/[_.]+/g, " ")}</span><span className="vc-list__value">{fact.value}</span></li>
                ))}
                {approved.length === 0 ? <li className="muted">{t("voice.knowledge.noFacts")}</li> : null}
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}
