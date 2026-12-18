"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { formatDuration, formatLatency, LANGUAGE_KEYS, ROLE_KEYS, voiceTestErrorKey } from "@/components/voice-agent/words";
import { YDeckApiError } from "@/src/api/client";
import {
  endVoiceTestCall,
  openVoiceTestListening,
  sendVoiceTestListeningAudio,
  getVoiceAgentSettings,
  startVoiceTestCall,
  streamVoiceTestTurn,
  turnLatencyMs,
  VOICE_LANGUAGES,
  VOICE_ROLES,
  type VoiceAudio,
  type VoiceLanguage,
  type VoiceRoleId,
} from "@/src/api/voice-agent";
import type { MessageKey } from "@/src/i18n/keys";
import { LiveUpload } from "@/src/lib/voice/liveUpload";
import { ReplyPlayer } from "@/src/lib/voice/player";
import { PushToTalkRecorder } from "@/src/lib/voice/recorder";
import { base64ToBytes } from "@/src/lib/voice/wav";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

type Phase = "setup" | "connecting" | "ready" | "recording" | "thinking" | "speaking" | "ended";
type Line = { id: number; speaker: "caller" | "agent" | "note"; text: string; latencyMs?: number | null };

function audioUrl(audio: VoiceAudio): string {
  const bytes = base64ToBytes(audio.base64);
  return URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: audio.mimeType }));
}

/**
 * A test call in the browser: the agent picks up and greets, you hold the button and speak, it answers aloud
 * from the company knowledge in the role you chose. Each call is kept and shows in Calls.
 */
export function VoiceTestCall() {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const { status, load, error: statusError, reload } = useVoiceAgent();

  const [language, setLanguage] = useState<VoiceLanguage>("uz");
  const [roleId, setRoleId] = useState<VoiceRoleId>("customer_service");
  const [phase, setPhase] = useState<Phase>("setup");
  const [lines, setLines] = useState<Line[]>([]);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [knowledge, setKnowledge] = useState<boolean | null>(null);

  const recorder = useRef<PushToTalkRecorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const playingUrl = useRef<string | null>(null);
  const replyPlayer = useRef<ReplyPlayer | null>(null);
  const turnRequest = useRef<AbortController | null>(null);
  const upload = useRef<LiveUpload | null>(null);
  const startedAt = useRef<number>(0);
  const lineId = useRef(0);
  const phaseRef = useRef<Phase>("setup");
  const transcriptEnd = useRef<HTMLDivElement | null>(null);
  phaseRef.current = phase;

  // Start from the workspace's own defaults.
  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    getVoiceAgentSettings(workspaceId, controller.signal)
      .then((settings) => { setLanguage(settings.defaultLanguage); setRoleId(settings.defaultRole); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [workspaceId]);

  useEffect(() => {
    if (phase === "setup" || phase === "ended") return;
    const timer = window.setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 500);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => { transcriptEnd.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [lines, phase]);

  const add = useCallback((line: Omit<Line, "id">) => {
    lineId.current += 1;
    setLines((current) => [...current, { ...line, id: lineId.current }]);
  }, []);

  const stopPlayback = useCallback(() => {
    replyPlayer.current?.stop();
    player.current?.pause();
    if (playingUrl.current) URL.revokeObjectURL(playingUrl.current);
    playingUrl.current = null;
  }, []);

  const play = useCallback(async (audio: VoiceAudio | null) => {
    stopPlayback();
    if (!audio) { setPhase("ready"); return; }
    const element = player.current ?? new Audio();
    player.current = element;
    const url = audioUrl(audio);
    playingUrl.current = url;
    element.src = url;
    element.onended = () => { if (phaseRef.current === "speaking") setPhase("ready"); };
    setPhase("speaking");
    try {
      await element.play();
    } catch {
      setPhase("ready");
    }
  }, [stopPlayback]);

  // Hang up when leaving the page, so the microphone light goes off and the call is closed.
  useEffect(() => () => {
    upload.current?.stop();
    turnRequest.current?.abort();
    stopPlayback();
    void replyPlayer.current?.close();
    void recorder.current?.close();
  }, [stopPlayback]);

  const begin = async () => {
    if (!workspaceId) return;
    setProblem(null);
    setLines([]);
    setPhase("connecting");
    try {
      const mic = recorder.current ?? new PushToTalkRecorder(setMicLevel, () => { if (phaseRef.current === "recording") void release(); });
      recorder.current = mic;
      await mic.open();
      const started = await startVoiceTestCall(workspaceId, { language, roleId });
      startedAt.current = Date.now();
      setElapsed(0);
      setCallId(started.callId);
      setKnowledge(started.companyKnowledge);
      add({ speaker: "agent", text: started.greeting });
      await play(started.audio);
    } catch (caught) {
      setProblem(voiceTestErrorKey(caught));
      await recorder.current?.close();
      setPhase("setup");
    }
  };

  const press = async () => {
    if (!recorder.current || !callId) return;
    if (phaseRef.current !== "ready" && phaseRef.current !== "speaking") return;
    // Speaking over the agent stops it, as on a real call, and drops the rest of its answer.
    turnRequest.current?.abort();
    turnRequest.current = null;
    stopPlayback();
    setProblem(null);
    setPhase("recording");
    try {
      await recorder.current.start();
    } catch (caught) {
      setProblem(voiceTestErrorKey(caught));
      setPhase("ready");
      return;
    }
    // The recording streams to the server while the caller speaks, so the text is ready soon after they let go.
    upload.current?.stop();
    if (workspaceId) {
      const mic = recorder.current;
      const streaming = new LiveUpload({
        open: () => openVoiceTestListening(workspaceId, callId, language).catch(() => null),
        send: (listenId, offset, bytes) => sendVoiceTestListeningAudio(workspaceId, callId, listenId, offset, bytes),
        samples: () => mic.samples(),
      });
      upload.current = streaming;
      streaming.start();
    }
  };

  async function release() {
    if (phaseRef.current !== "recording" || !recorder.current || !workspaceId || !callId) return;
    const listenId = upload.current?.stop() ?? null;
    upload.current = null;
    const { wav, seconds } = recorder.current.stop();
    if (seconds < 0.35) {
      setProblem("voice.test.error.tooShort");
      setPhase("ready");
      return;
    }
    setPhase("thinking");
    // The reply plays sentence by sentence as the server makes it, from the first sentence on.
    const request = new AbortController();
    turnRequest.current = request;
    const live = ReplyPlayer.supported() ? (replyPlayer.current ??= new ReplyPlayer(() => {
      // Only a reply that played to its end gets here (talking over it stops it first).
      if (phaseRef.current === "speaking" || phaseRef.current === "thinking") { phaseRef.current = "ready"; setPhase("ready"); }
    })) : null;
    live?.start();
    let shownCaller = false;
    let clips = 0;
    try {
      const turn = await streamVoiceTestTurn(workspaceId, callId, wav, {
        language,
        listenId,
        signal: request.signal,
        onEvent: (event) => {
          if (request.signal.aborted) return;
          if (event.type === "heard") {
            add({ speaker: "caller", text: event.transcript });
            shownCaller = true;
            return;
          }
          if (!live) return;
          clips += 1;
          live.add(base64ToBytes(event.audio.base64));
          if (phaseRef.current === "thinking") setPhase("speaking");
        },
      });
      if (request.signal.aborted) return;
      turnRequest.current = null;
      if (!turn.heard) {
        add({ speaker: "note", text: t("voice.test.notHeard") });
        setPhase("ready");
        return;
      }
      if (!shownCaller) add({ speaker: "caller", text: turn.transcript });
      if (turn.reply) add({ speaker: "agent", text: turn.reply, latencyMs: turnLatencyMs(turn) });
      if (turn.audio || !clips || !live) {
        // A server that sends the whole answer at once, or a browser that cannot play the pieces.
        await play(turn.audio);
        return;
      }
      setPhase("speaking");
      live.finish();
    } catch (caught) {
      if (request.signal.aborted) return;
      turnRequest.current = null;
      live?.stop();
      setProblem(voiceTestErrorKey(caught));
      if (caught instanceof YDeckApiError && caught.code === "VOICE_TEST_CALL_NOT_FOUND") { await hangUp(false); return; }
      setPhase("ready");
    }
  }

  async function hangUp(tellServer = true) {
    upload.current?.stop();
    upload.current = null;
    turnRequest.current?.abort();
    turnRequest.current = null;
    stopPlayback();
    await recorder.current?.close();
    recorder.current = null;
    setMicLevel(0);
    if (tellServer && workspaceId && callId) await endVoiceTestCall(workspaceId, callId).catch(() => undefined);
    setPhase("ended");
  }

  // Hold Space to talk, like a walkie-talkie, unless typing somewhere.
  useEffect(() => {
    const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || typing(event.target)) return;
      if (phaseRef.current === "ready" || phaseRef.current === "speaking") { event.preventDefault(); void press(); }
    };
    const up = (event: KeyboardEvent) => {
      if (event.code !== "Space" || typing(event.target)) return;
      if (phaseRef.current === "recording") { event.preventDefault(); void release(); }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  });

  if (load === "loading" && !status) {
    return <Loading label={t("common.loading")}><CardSkeleton rows={6} /></Loading>;
  }
  if (load === "error" || !status) {
    return (
      <div className="alert crit" role="alert">
        <Icon name="i-alert" />
        <div><b>{t("voice.unavailable.title")}</b><p>{statusError?.status === 404 ? t("voice.unavailable.server") : t("voice.unavailable.text")}</p></div>
        <button type="button" className="btn sm" onClick={reload}>{t("common.tryAgain")}</button>
      </div>
    );
  }

  const ready = status.browserTest.languages.find((entry) => entry.id === language)?.speechReady ?? false;
  const inCall = phase !== "setup" && phase !== "ended";
  const phaseKey: Record<Phase, MessageKey> = {
    setup: "voice.test.phase.setup",
    connecting: "voice.test.phase.connecting",
    ready: "voice.test.phase.ready",
    recording: "voice.test.phase.recording",
    thinking: "voice.test.phase.thinking",
    speaking: "voice.test.phase.speaking",
    ended: "voice.test.phase.ended",
  };

  return (
    <div className="vc-test">
      <section className="card vc-call" aria-label={t("voice.test.callPanel")}>
        <div className="card-h">
          <h2>{t("voice.test.title")}</h2>
          <span className="sub">{t("voice.test.sub")}</span>
        </div>
        <div className="card-b vc-call__body">
          <div className="vc-options">
            <div className="field">
              <span className="lbl" id="vc-lang">{t("voice.test.language")}</span>
              <div className="seg" role="group" aria-labelledby="vc-lang">
                {VOICE_LANGUAGES.map((option) => (
                  <button key={option} type="button" aria-pressed={language === option} disabled={inCall} onClick={() => setLanguage(option)}>{t(LANGUAGE_KEYS[option])}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="lbl" id="vc-role">{t("voice.test.role")}</span>
              <div className="seg" role="group" aria-labelledby="vc-role">
                {VOICE_ROLES.map((option) => (
                  <button key={option} type="button" aria-pressed={roleId === option} disabled={inCall} onClick={() => setRoleId(option)}>{t(ROLE_KEYS[option])}</button>
                ))}
              </div>
            </div>
          </div>

          <div className={`vc-stage vc-stage--${phase}`}>
            <div className="vc-timer tnum" aria-live="off">{inCall || phase === "ended" ? formatDuration(elapsed) : "0:00"}</div>
            <p className="vc-phase" role="status" aria-live="polite">{t(phaseKey[phase])}</p>

            {inCall ? (
              <button
                type="button"
                className="vc-talk"
                aria-label={t("voice.test.hold")}
                aria-pressed={phase === "recording"}
                disabled={phase === "connecting" || phase === "thinking"}
                onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); void press(); }}
                onPointerUp={() => void release()}
                onPointerCancel={() => void release()}
                onContextMenu={(event) => event.preventDefault()}
                style={{ ["--lvl" as string]: String(phase === "recording" ? micLevel : 0) }}
              >
                <span className="vc-talk__ring" aria-hidden />
                <Icon name="i-mic" size={34} />
              </button>
            ) : (
              <button type="button" className="vc-start" onClick={() => void begin()} disabled={!ready}>
                <Icon name="i-phone" size={26} />
                <span>{phase === "ended" ? t("voice.test.again") : t("voice.test.start")}</span>
              </button>
            )}

            <p className="vc-hint">
              {inCall ? t("voice.test.hint") : ready ? t("voice.test.micHint") : t("voice.test.notReadyHint")}
            </p>
            {inCall ? <button type="button" className="btn danger" onClick={() => void hangUp()}>{t("voice.test.end")}</button> : null}
          </div>

          {!ready ? (
            <div className="alert warn" role="note">
              <Icon name="i-info" />
              <div><b>{t("voice.test.notReady.title")}</b><p>{t("voice.test.notReady.text", { language: t(LANGUAGE_KEYS[language]) })}</p></div>
            </div>
          ) : null}
          {knowledge === false ? (
            <div className="alert info" role="note">
              <Icon name="i-book" />
              <div><b>{t("voice.test.noKnowledge.title")}</b><p>{t("voice.test.noKnowledge.text")}</p></div>
            </div>
          ) : null}
          {problem ? (
            <div className="alert crit" role="alert">
              <Icon name="i-alert" />
              <div><p>{t(problem)}</p></div>
              <button type="button" className="btn sm ghost" onClick={() => setProblem(null)}>{t("common.dismiss")}</button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="card vc-transcript" aria-label={t("voice.test.transcript")}>
        <div className="card-h">
          <h2>{t("voice.test.transcript")}</h2>
          {callId && phase === "ended" ? <span className="end"><Link className="btn sm" href={`/voice-agent/calls?call=${encodeURIComponent(callId)}`}>{t("voice.test.openCall")}</Link></span> : null}
        </div>
        {lines.length === 0 ? (
          <div className="empty">
            <span className="empty-mark"><Icon name="i-wave" /></span>
            <b>{t("voice.test.empty.title")}</b>
            <p>{t("voice.test.empty.text")}</p>
          </div>
        ) : (
          <div className="msgs vc-msgs">
            {lines.map((line) => line.speaker === "note" ? (
              <p key={line.id} className="vc-note">{line.text}</p>
            ) : (
              <div key={line.id} className={`m ${line.speaker === "agent" ? "agent" : "in"}`}>
                {line.text}
                <span className="meta">
                  {line.speaker === "agent" ? t("voice.speaker.agent") : t("voice.speaker.you")}
                  {line.latencyMs != null ? ` · ${t("voice.test.answeredIn", { time: formatLatency(line.latencyMs) ?? "" })}` : ""}
                </span>
              </div>
            ))}
            {phase === "thinking" ? <div className="m agent vc-typing" aria-hidden><i /><i /><i /></div> : null}
            <div ref={transcriptEnd} />
          </div>
        )}
      </section>
    </div>
  );
}
