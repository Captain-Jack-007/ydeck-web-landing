"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading, TableSkeleton } from "@/components/console/Skeleton";
import { formatDuration, formatLatency, formatWhen, LANGUAGE_KEYS, ROLE_KEYS } from "@/components/voice-agent/words";
import { getVoiceCall, listVoiceCalls, type VoiceCall, type VoiceCallListItem, type VoiceCallTurn } from "@/src/api/voice-agent";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

type Load = "loading" | "ready" | "error";

function CallStatus({ call }: { call: VoiceCall }) {
  const { t } = useI18n();
  if (call.status === "active") return <span className="pill info">{t("voice.call.status.active")}</span>;
  if (call.status === "failed") return <span className="pill crit">{t("voice.call.status.failed")}</span>;
  if (call.status === "handed_off") return <span className="pill warn">{t("voice.call.status.handed_off")}</span>;
  return <span className="pill idle">{t("voice.call.status.completed")}</span>;
}

function CallDetail({ workspaceId, callId, onClose }: { workspaceId: string; callId: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const [state, setState] = useState<{ load: Load; call?: VoiceCall; turns?: VoiceCallTurn[] }>({ load: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ load: "loading" });
    getVoiceCall(workspaceId, callId, controller.signal)
      .then((result) => setState({ load: "ready", call: result.call, turns: result.turns }))
      .catch(() => { if (!controller.signal.aborted) setState({ load: "error" }); });
    return () => controller.abort();
  }, [workspaceId, callId, attempt]);

  const latencies = (state.turns ?? []).map((turn) => turn.responseLatencyMs).filter((value): value is number => value != null);
  const average = latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : null;

  return (
    <section className="card vc-detail" aria-label={t("voice.calls.detail")}>
      <div className="card-h">
        <h2>{state.call ? t(state.call.isTest ? "voice.calls.testCall" : "voice.calls.phoneCall") : t("voice.calls.detail")}</h2>
        {state.call ? <CallStatus call={state.call} /> : null}
        <span className="end"><button type="button" className="icon-btn" aria-label={t("common.dismiss")} onClick={onClose}><Icon name="i-x" /></button></span>
      </div>
      {state.load === "loading" ? <div className="card-b"><Loading label={t("common.loading")}><CardSkeleton rows={5} heading={false} /></Loading></div> : null}
      {state.load === "error" ? (
        <div className="card-b"><div className="alert crit" role="alert"><Icon name="i-alert" /><div><p>{t("voice.calls.detailError")}</p></div><button type="button" className="btn sm" onClick={() => setAttempt((value) => value + 1)}>{t("common.tryAgain")}</button></div></div>
      ) : null}
      {state.load === "ready" && state.call ? (
        <>
          <div className="card-b vc-detail__facts">
            <div className="kv">
              <div><span>{t("voice.calls.col.when")}</span><b>{formatWhen(state.call.startedAt, locale)}</b></div>
              <div><span>{t("voice.calls.col.duration")}</span><b className="tnum">{formatDuration(state.call.durationSeconds)}</b></div>
              <div><span>{t("voice.calls.col.role")}</span><b>{t(ROLE_KEYS[state.call.roleId])}</b></div>
              <div><span>{t("voice.calls.col.language")}</span><b>{state.call.language ? t(LANGUAGE_KEYS[state.call.language]) : t("common.notSet")}</b></div>
              <div><span>{t("voice.calls.averageReply")}</span><b className="tnum">{formatLatency(average) ?? "—"}</b></div>
            </div>
          </div>
          <div className="msgs vc-msgs">
            {(state.turns ?? []).map((turn) => (
              <div key={turn.index} className={`m ${turn.speaker === "agent" ? "agent" : "in"}`}>
                {turn.text}
                <span className="meta tnum">
                  {turn.speaker === "agent" ? t("voice.speaker.agent") : t("voice.speaker.caller")} · {formatDuration(turn.startMs / 1000)}
                  {turn.responseLatencyMs != null ? ` · ${t("voice.test.answeredIn", { time: formatLatency(turn.responseLatencyMs) ?? "" })}` : ""}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

/** Every call Voice Agent took, newest first, with the transcript of the one you open. */
export function VoiceCalls() {
  const { t, locale } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const router = useRouter();
  const pathname = usePathname() ?? "/voice-agent/calls";
  const searchParams = useSearchParams();
  const openId = searchParams?.get("call") ?? null;
  const [calls, setCalls] = useState<VoiceCallListItem[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [more, setMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setLoad("loading");
    listVoiceCalls(workspaceId, { limit: 30 }, controller.signal)
      .then((result) => { setCalls(result.calls); setNext(result.nextBefore); setLoad("ready"); })
      .catch(() => { if (!controller.signal.aborted) setLoad("error"); });
    return () => controller.abort();
  }, [workspaceId, attempt]);

  const loadMore = async () => {
    if (!workspaceId || !next) return;
    setMore(true);
    try {
      const result = await listVoiceCalls(workspaceId, { limit: 30, before: next });
      setCalls((current) => [...current, ...result.calls]);
      setNext(result.nextBefore);
    } finally {
      setMore(false);
    }
  };

  const open = useCallback((id: string | null) => {
    router.replace(id ? `${pathname}?call=${encodeURIComponent(id)}` : pathname, { scroll: false });
  }, [pathname, router]);

  if (load === "loading") return <Loading label={t("common.loading")}><TableSkeleton rows={6} cols={5} /></Loading>;
  if (load === "error") {
    return (
      <div className="alert crit" role="alert">
        <Icon name="i-alert" /><div><p>{t("voice.calls.error")}</p></div>
        <button type="button" className="btn sm" onClick={() => setAttempt((value) => value + 1)}>{t("common.tryAgain")}</button>
      </div>
    );
  }
  if (calls.length === 0) {
    return (
      <section className="card">
        <div className="empty">
          <span className="empty-mark"><Icon name="i-phone" /></span>
          <b>{t("voice.calls.empty.title")}</b>
          <p>{t("voice.calls.empty.text")}</p>
          <Link className="btn primary" href="/voice-agent/test">{t("voice.overview.tryCall")}</Link>
        </div>
      </section>
    );
  }

  return (
    <div className={`vc-calls${openId ? " vc-calls--open" : ""}`}>
      <section className="card">
        <div className="card-h">
          <h2>{t("voice.calls.title")}</h2>
          <span className="sub">{t("voice.calls.sub")}</span>
          <span className="end"><button type="button" className="btn sm ghost" onClick={() => setAttempt((value) => value + 1)}><Icon name="i-refresh" />{t("voice.calls.refresh")}</button></span>
        </div>
        <div className="tbl-wrap">
          <table className="vc-table">
            <thead>
              <tr>
                <th>{t("voice.calls.col.when")}</th>
                <th>{t("voice.calls.col.caller")}</th>
                <th>{t("voice.calls.col.role")}</th>
                <th>{t("voice.calls.col.firstWords")}</th>
                <th className="num">{t("voice.calls.col.duration")}</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((call) => (
                <tr key={call.id} aria-selected={openId === call.id} onClick={() => open(call.id)}>
                  <td className="tnum">{formatWhen(call.startedAt, locale)}</td>
                  <td>
                    <button type="button" className="link vc-row-open" onClick={(event) => { event.stopPropagation(); open(call.id); }}>
                      {call.isTest ? t("voice.calls.browserTest") : call.callerNumber ?? t("voice.calls.unknownCaller")}
                    </button>
                    {call.status === "active" ? <span className="pill info vc-live">{t("voice.call.status.active")}</span> : null}
                  </td>
                  <td>{t(ROLE_KEYS[call.roleId])}{call.language ? <span className="muted"> · {t(LANGUAGE_KEYS[call.language])}</span> : null}</td>
                  <td className="vc-first">{call.firstWords ?? "—"}</td>
                  <td className="num tnum">{formatDuration(call.durationSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {next ? <div className="card-b vc-more"><button type="button" className="btn sm" disabled={more} onClick={() => void loadMore()}>{more ? t("common.loading") : t("voice.calls.more")}</button></div> : null}
      </section>
      {openId && workspaceId ? <CallDetail key={openId} workspaceId={workspaceId} callId={openId} onClose={() => open(null)} /> : null}
    </div>
  );
}
