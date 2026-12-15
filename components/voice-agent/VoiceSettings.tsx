"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { LANGUAGE_KEYS, ROLE_KEYS } from "@/components/voice-agent/words";
import { getHumanErrorMessage } from "@/src/api/client";
import {
  getVoiceAgentSettings,
  updateVoiceAgentSettings,
  VOICE_LANGUAGES,
  VOICE_ROLES,
  type VoiceAgentSettings,
  type VoiceLanguage,
} from "@/src/api/voice-agent";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

type Draft = {
  agentName: string;
  defaultRole: VoiceAgentSettings["defaultRole"];
  defaultLanguage: VoiceLanguage;
  greetings: Record<VoiceLanguage, string>;
  extraInstructions: string;
};

function toDraft(settings: VoiceAgentSettings): Draft {
  return {
    agentName: settings.agentName ?? "",
    defaultRole: settings.defaultRole,
    defaultLanguage: settings.defaultLanguage,
    greetings: { uz: settings.greetings.uz ?? "", ru: settings.greetings.ru ?? "", en: settings.greetings.en ?? "" },
    extraInstructions: settings.extraInstructions ?? "",
  };
}

/** How Voice Agent introduces itself, which role and language a call starts in, and what the team adds. */
export function VoiceSettings() {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const { reload } = useVoiceAgent();
  const [saved, setSaved] = useState<VoiceAgentSettings | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "crit"; text: string } | null>(null);
  const [greetingLanguage, setGreetingLanguage] = useState<VoiceLanguage>("uz");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setLoad("loading");
    getVoiceAgentSettings(workspaceId, controller.signal)
      .then((settings) => { setSaved(settings); setDraft(toDraft(settings)); setGreetingLanguage(settings.defaultLanguage); setLoad("ready"); })
      .catch(() => { if (!controller.signal.aborted) setLoad("error"); });
    return () => controller.abort();
  }, [workspaceId, attempt]);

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
  );
}
