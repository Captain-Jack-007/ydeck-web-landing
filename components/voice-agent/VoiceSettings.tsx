"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { RemoveVoiceAgent } from "@/components/voice-agent/AddVoiceAgent";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { ENGINE_KEYS, engineKey, formatVoiceSpeed, LANGUAGE_KEYS, ROLE_KEYS, voiceSpeedOptions } from "@/components/voice-agent/words";
import { getHumanErrorMessage } from "@/src/api/client";
import {
  getVoiceAgentSettings,
  listVoiceAgentVoices,
  updateVoiceAgentSettings,
  VOICE_LANGUAGES,
  VOICE_ROLES,
  VOICE_SPEECH_ENGINES,
  type VoiceAgentSettings,
  type VoiceAgentStatus,
  type VoiceAgentVoiceList,
  type VoiceChoice,
  type VoiceLanguage,
  type VoiceSpeechChoice,
  type VoiceSpeechEngine,
} from "@/src/api/voice-agent";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

type Draft = {
  agentName: string;
  defaultRole: VoiceAgentSettings["defaultRole"];
  defaultLanguage: VoiceLanguage;
  greetings: Record<VoiceLanguage, string>;
  extraInstructions: string;
  speech: Record<VoiceLanguage, VoiceSpeechChoice>;
  /** Null on servers that cannot set it yet. */
  speakingSpeed: number | null;
  /** Null on servers that cannot set voices yet. */
  voices: Record<VoiceLanguage, VoiceChoice | null> | null;
};

type VoiceListState = { state: "loading" } | { state: "ready"; list: VoiceAgentVoiceList } | { state: "error" };

type SpeechService = keyof VoiceSpeechChoice;
const NO_CHOICE: VoiceSpeechChoice = { listen: null, speak: null };
const ENGINE_OPTIONS: Array<VoiceSpeechEngine | null> = [null, ...VOICE_SPEECH_ENGINES];

function toDraft(settings: VoiceAgentSettings): Draft {
  return {
    agentName: settings.agentName ?? "",
    defaultRole: settings.defaultRole,
    defaultLanguage: settings.defaultLanguage,
    greetings: { uz: settings.greetings.uz ?? "", ru: settings.greetings.ru ?? "", en: settings.greetings.en ?? "" },
    extraInstructions: settings.extraInstructions ?? "",
    speakingSpeed: typeof settings.speakingSpeed === "number" ? settings.speakingSpeed : null,
    voices: settings.voices ? { uz: settings.voices.uz ?? null, ru: settings.voices.ru ?? null, en: settings.voices.en ?? null } : null,
    speech: {
      uz: settings.speech?.uz ?? NO_CHOICE,
      ru: settings.speech?.ru ?? NO_CHOICE,
      en: settings.speech?.en ?? NO_CHOICE,
    },
  };
}

/** Whether an engine runs on this server for a service; true when an older server does not say. */
function engineRuns(status: VoiceAgentStatus | null, engine: VoiceSpeechEngine, service: SpeechService) {
  const entry = status?.speechEngines?.find((item) => item.id === engine);
  return entry ? entry[service] : true;
}

/** How Voice Agent introduces itself, which role and language a call starts in, and what the team adds. */
export function VoiceSettings() {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const { status, reload, canManage } = useVoiceAgent();
  const [saved, setSaved] = useState<VoiceAgentSettings | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "crit"; text: string } | null>(null);
  const [greetingLanguage, setGreetingLanguage] = useState<VoiceLanguage>("uz");
  const [attempt, setAttempt] = useState(0);
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>("uz");
  const [voiceLists, setVoiceLists] = useState<Partial<Record<VoiceLanguage, VoiceListState>>>({});
  const [voiceAttempt, setVoiceAttempt] = useState(0);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setLoad("loading");
    getVoiceAgentSettings(workspaceId, controller.signal)
      .then((settings) => { setSaved(settings); setDraft(toDraft(settings)); setGreetingLanguage(settings.defaultLanguage); setVoiceLanguage(settings.defaultLanguage); setLoad("ready"); })
      .catch(() => { if (!controller.signal.aborted) setLoad("error"); });
    return () => controller.abort();
  }, [workspaceId, attempt]);

  // The voices a language can use come from the engine that speaks it, so the list is asked for per language and
  // asked again after a save (the engine may have changed).
  const voicesSupported = Boolean(saved?.voices) && canManage;
  useEffect(() => {
    if (!workspaceId || !voicesSupported) return;
    const controller = new AbortController();
    setVoiceLists((current) => ({ ...current, [voiceLanguage]: { state: "loading" } }));
    listVoiceAgentVoices(workspaceId, voiceLanguage, controller.signal)
      .then((list) => setVoiceLists((current) => ({ ...current, [voiceLanguage]: { state: "ready", list } })))
      .catch(() => { if (!controller.signal.aborted) setVoiceLists((current) => ({ ...current, [voiceLanguage]: { state: "error" } })); });
    return () => controller.abort();
  }, [workspaceId, voicesSupported, voiceLanguage, voiceAttempt, saved?.updatedAt]);

  const dirty = useMemo(() => Boolean(saved && draft && JSON.stringify(toDraft(saved)) !== JSON.stringify(draft)), [saved, draft]);

  if (load === "loading") return <Loading label={t("common.loading")}><CardSkeleton rows={5} /><CardSkeleton rows={3} /></Loading>;
  if (load === "error" || !draft) {
    return <div className="alert crit" role="alert"><Icon name="i-alert" /><div><p>{t("voice.settings.loadError")}</p></div><button type="button" className="btn sm" onClick={() => setAttempt((value) => value + 1)}>{t("common.tryAgain")}</button></div>;
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => { setDraft((current) => current ? { ...current, [key]: value } : current); setMessage(null); };

  const save = async () => {
    if (!workspaceId || !draft) return;
    setSaving(true);
    setMessage(null);
    try {
      const next = await updateVoiceAgentSettings(workspaceId, {
        agentName: draft.agentName.trim() || null,
        defaultRole: draft.defaultRole,
        defaultLanguage: draft.defaultLanguage,
        greetings: { uz: draft.greetings.uz.trim() || null, ru: draft.greetings.ru.trim() || null, en: draft.greetings.en.trim() || null },
        extraInstructions: draft.extraInstructions.trim() || null,
        // Older servers refuse fields they do not know, so the engine choice goes only where it came from.
        ...(saved?.speech ? { speech: draft.speech } : {}),
        ...(draft.speakingSpeed !== null ? { speakingSpeed: draft.speakingSpeed } : {}),
        ...(draft.voices !== null ? { voices: draft.voices } : {}),
      });
      setSaved(next);
      setDraft(toDraft(next));
      setMessage({ tone: "ok", text: t("voice.settings.saved") });
      reload();
    } catch (error) {
      setMessage({ tone: "crit", text: getHumanErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <form className="vc-settings" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <section className="card">
        <div className="card-h"><h2>{t("voice.settings.identity")}</h2><span className="sub">{t("voice.settings.identitySub")}</span></div>
        <div className="card-b form">
          <div className="field">
            <label htmlFor="vc-name">{t("voice.settings.name")}</label>
            <input id="vc-name" className="input" maxLength={60} value={draft.agentName} placeholder={t("voice.settings.namePlaceholder")} onChange={(event) => set("agentName", event.target.value)} />
            <small>{t("voice.settings.nameHelp")}</small>
          </div>
          <div className="form-2">
            <div className="field">
              <span className="lbl" id="vc-default-role">{t("voice.settings.role")}</span>
              <div className="seg" role="group" aria-labelledby="vc-default-role">
                {VOICE_ROLES.map((role) => <button key={role} type="button" aria-pressed={draft.defaultRole === role} onClick={() => set("defaultRole", role)}>{t(ROLE_KEYS[role])}</button>)}
              </div>
              <small>{t("voice.settings.roleHelp")}</small>
            </div>
            <div className="field">
              <span className="lbl" id="vc-default-lang">{t("voice.settings.language")}</span>
              <div className="seg" role="group" aria-labelledby="vc-default-lang">
                {VOICE_LANGUAGES.map((language) => <button key={language} type="button" aria-pressed={draft.defaultLanguage === language} onClick={() => set("defaultLanguage", language)}>{t(LANGUAGE_KEYS[language])}</button>)}
              </div>
              <small>{t("voice.settings.languageHelp")}</small>
            </div>
          </div>
        </div>
      </section>

      {draft.voices !== null || draft.speakingSpeed !== null ? (
        <section className="card" aria-labelledby="vc-voice-title">
          <div className="card-h">
            <h2 id="vc-voice-title">{t("voice.settings.voice")}</h2>
            <span className="sub">{t("voice.settings.voiceSub")}</span>
          </div>
          <div className="card-b form">
            {draft.voices !== null ? (
              <div className="field">
                <div className="vc-voice-head">
                  <label htmlFor="vc-voice">{t("voice.settings.voiceLabel", { language: t(LANGUAGE_KEYS[voiceLanguage]) })}</label>
                  <span className="seg" role="group" aria-label={t("voice.settings.voiceLanguage")}>
                    {VOICE_LANGUAGES.map((language) => <button key={language} type="button" aria-pressed={voiceLanguage === language} onClick={() => setVoiceLanguage(language)}>{t(LANGUAGE_KEYS[language])}</button>)}
                  </span>
                </div>
                <VoicePicker
                  state={voicesSupported ? voiceLists[voiceLanguage] ?? { state: "loading" } : null}
                  value={draft.voices[voiceLanguage]}
                  onChange={(choice) => set("voices", { ...(draft.voices ?? { uz: null, ru: null, en: null }), [voiceLanguage]: choice })}
                  onRetry={() => setVoiceAttempt((value) => value + 1)}
                />
              </div>
            ) : null}
            {draft.speakingSpeed !== null ? (
              <div className="field">
                <span className="lbl" id="vc-speed">{t("voice.settings.speed")}</span>
                <div className="seg" role="group" aria-labelledby="vc-speed">
                  {voiceSpeedOptions(saved?.speakingSpeed).map((speed) => (
                    <button key={speed} type="button" className="tnum" aria-pressed={draft.speakingSpeed === speed} onClick={() => set("speakingSpeed", speed)}>{formatVoiceSpeed(speed)}</button>
                  ))}
                </div>
                <small>{t("voice.settings.speedHelp")}</small>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-h">
          <h2>{t("voice.settings.greeting")}</h2>
          <span className="end">
            <span className="seg" role="group" aria-label={t("voice.settings.greetingLanguage")}>
              {VOICE_LANGUAGES.map((language) => <button key={language} type="button" aria-pressed={greetingLanguage === language} onClick={() => setGreetingLanguage(language)}>{t(LANGUAGE_KEYS[language])}</button>)}
            </span>
          </span>
        </div>
        <div className="card-b form">
          <div className="field">
            <label htmlFor="vc-greeting">{t("voice.settings.greetingLabel", { language: t(LANGUAGE_KEYS[greetingLanguage]) })}</label>
            <textarea id="vc-greeting" className="input" rows={3} maxLength={300} value={draft.greetings[greetingLanguage]} placeholder={t("voice.settings.greetingPlaceholder")} onChange={(event) => set("greetings", { ...draft.greetings, [greetingLanguage]: event.target.value })} />
            <small>{t("voice.settings.greetingHelp")}</small>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-h"><h2>{t("voice.settings.guidance")}</h2><span className="sub">{t("voice.settings.guidanceSub")}</span></div>
        <div className="card-b form">
          <div className="field">
            <label htmlFor="vc-guidance" className="vc-sr">{t("voice.settings.guidance")}</label>
            <textarea id="vc-guidance" className="input" rows={5} maxLength={2000} value={draft.extraInstructions} placeholder={t("voice.settings.guidancePlaceholder")} onChange={(event) => set("extraInstructions", event.target.value)} />
            <small className="tnum">{draft.extraInstructions.length} / 2000</small>
          </div>
        </div>
      </section>

      {saved?.speech ? (
        <section className="card" aria-labelledby="vc-engines-title">
          <div className="card-h"><h2 id="vc-engines-title">{t("voice.settings.engines")}</h2><span className="sub">{t("voice.settings.enginesSub")}</span></div>
          <div className="card-b">
            <div className="vc-engines" role="table" aria-labelledby="vc-engines-title">
              <div className="vc-engines__row vc-engines__head" role="row">
                <span role="columnheader">{t("voice.settings.engineLanguage")}</span>
                <span role="columnheader">{t("voice.settings.engineListen")}</span>
                <span role="columnheader">{t("voice.settings.engineSpeak")}</span>
              </div>
              {VOICE_LANGUAGES.map((language) => (
                <div className="vc-engines__row" role="row" key={language}>
                  <span role="rowheader" className="vc-engines__lang">{t(LANGUAGE_KEYS[language])}</span>
                  {(["listen", "speak"] as const).map((service) => {
                    const choice = draft.speech[language][service];
                    const savedChoice = saved.speech?.[language]?.[service] ?? null;
                    const current = status?.browserTest.languages.find((entry) => entry.id === language)?.[service];
                    const currentKey = engineKey(current);
                    const labelId = `vc-engine-${language}-${service}`;
                    let hint: string | null = null;
                    if (choice !== null && !engineRuns(status, choice, service)) hint = t("voice.settings.engineNotSetUp");
                    else if (choice === null && savedChoice === null && currentKey) hint = t("voice.settings.engineDefaultNow", { engine: t(currentKey) });
                    return (
                      <div role="cell" className="vc-engines__cell" key={service}>
                        <span id={labelId} className="vc-sr">{t(service === "listen" ? "voice.settings.engineListenFor" : "voice.settings.engineSpeakFor", { language: t(LANGUAGE_KEYS[language]) })}</span>
                        <span className="seg" role="group" aria-labelledby={labelId}>
                          {ENGINE_OPTIONS.map((engine) => {
                            const unavailable = engine !== null && !engineRuns(status, engine, service) && savedChoice !== engine;
                            return (
                              <button
                                key={engine ?? "default"}
                                type="button"
                                aria-pressed={choice === engine}
                                disabled={unavailable}
                                title={unavailable ? t("voice.settings.engineNotSetUp") : undefined}
                                onClick={() => set("speech", { ...draft.speech, [language]: { ...draft.speech[language], [service]: engine } })}
                              >
                                {engine ? t(ENGINE_KEYS[engine]) : t("voice.settings.engineDefault")}
                              </button>
                            );
                          })}
                        </span>
                        {hint ? <small className={choice !== null ? "vc-engines__warn" : "muted"}>{hint}</small> : null}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <p className="muted vc-small vc-engines__note">{t("voice.settings.enginesNote")}</p>
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-h"><h2>{t("voice.settings.recording")}</h2><span className="end"><span className="pill idle">{t("voice.settings.recordingOff")}</span></span></div>
        <div className="card-b"><p className="muted vc-small">{t("voice.settings.recordingText")}</p></div>
      </section>

      <div className="vc-savebar" data-dirty={dirty || undefined}>
        {message ? <span className={`vc-savebar__msg ${message.tone}`} role="status">{message.text}</span> : <span className="muted vc-small">{dirty ? t("voice.settings.unsaved") : t("voice.settings.upToDate")}</span>}
        <span className="end">
          <button type="button" className="btn ghost" disabled={!dirty || saving} onClick={() => saved && setDraft(toDraft(saved))}>{t("common.discard")}</button>
          <button type="submit" className="btn primary" disabled={!dirty || saving}>{saving ? t("common.saving") : t("common.save")}</button>
        </span>
      </div>
    </form>
    <RemoveVoiceAgent />
    </>
  );
}

/** One language's voice: the engine's default, or one of the voices that engine lists. */
function VoicePicker({ state, value, onChange, onRetry }: {
  state: VoiceListState | null;
  value: VoiceChoice | null;
  onChange: (choice: VoiceChoice | null) => void;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  if (state === null) return <small>{t("voice.settings.voiceOwnerOnly")}</small>;
  if (state.state === "error") {
    return (
      <div className="vc-voice-note">
        <small className="vc-engines__warn">{t("voice.settings.voiceLoadError")}</small>
        <button type="button" className="btn sm ghost" onClick={onRetry}>{t("common.tryAgain")}</button>
      </div>
    );
  }
  const list = state.state === "ready" ? state.list : null;
  const current = value && list && value.provider === list.provider ? value.id : "";
  const known = list?.voices.some((voice) => voice.id === current) ?? false;
  const picked = list?.voices.find((voice) => voice.id === current) ?? null;
  return (
    <>
      <select
        id="vc-voice"
        className="input"
        value={current}
        disabled={!list || list.voices.length === 0}
        onChange={(event) => {
          const id = event.target.value;
          onChange(id && list ? { provider: list.provider as VoiceChoice["provider"], id } : null);
        }}
      >
        <option value="">{list ? t("voice.settings.voiceDefault") : t("common.loading")}</option>
        {current && !known ? <option value={current}>{current}</option> : null}
        {list?.voices.map((voice) => <option key={voice.id} value={voice.id}>{voice.name}</option>)}
      </select>
      <small>
        {list && list.voices.length === 0
          ? t("voice.settings.voiceOnlyOne")
          : picked?.description || t("voice.settings.voiceHelp")}
      </small>
    </>
  );
}
