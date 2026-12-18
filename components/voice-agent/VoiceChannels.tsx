"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { LANGUAGE_KEYS, ROLE_KEYS } from "@/components/voice-agent/words";
import { listVoiceNumbers, type VoiceNumber } from "@/src/api/voice-agent";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/** Where callers reach Voice Agent: the browser test today; a website widget and phone numbers next. */
export function VoiceChannels() {
  const { t } = useI18n();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;
  const { status, load } = useVoiceAgent();
  const [numbers, setNumbers] = useState<VoiceNumber[] | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    listVoiceNumbers(workspaceId, controller.signal)
      .then(setNumbers)
      .catch(() => { if (!controller.signal.aborted) setNumbers([]); });
    return () => controller.abort();
  }, [workspaceId]);

  if (load === "loading" && !status) return <Loading label={t("common.loading")}><CardSkeleton rows={4} /><CardSkeleton rows={3} /></Loading>;
  const languages = status?.browserTest.languages ?? [];
  const browserReady = status?.browserTest.available ?? false;

  return (
    <div className="vc-channels">
      <section className="card vc-channel">
        <div className="card-h">
          <span className="vc-channel__mark" aria-hidden><Icon name="i-mic" size={18} /></span>
          <div><h2>{t("voice.channels.browser.title")}</h2><span className="sub">{t("voice.channels.browser.sub")}</span></div>
          <span className="end"><span className={`pill ${browserReady ? "ok" : "warn"}`}>{browserReady ? t("voice.channels.ready") : t("voice.channels.needsSpeech")}</span></span>
        </div>
        <div className="card-b">
          <ul className="vc-langs">
            {languages.map((entry) => (
              <li key={entry.id}>
                <span>{t(LANGUAGE_KEYS[entry.id])}</span>
                <span className={`pill ${entry.speechReady ? "ok" : "idle"}`}>{entry.speechReady ? t("voice.channels.lang.ready") : t("voice.channels.lang.notReady")}</span>
              </li>
            ))}
          </ul>
          {!browserReady ? <p className="muted vc-small">{t("voice.channels.speechHelp")}</p> : null}
          <Link className="btn primary" href="/voice-agent/test"><Icon name="i-mic" />{t("voice.overview.tryCall")}</Link>
        </div>
      </section>

      <section className="card vc-channel">
        <div className="card-h">
          <span className="vc-channel__mark" aria-hidden><Icon name="i-phone" size={18} /></span>
          <div><h2>{t("voice.channels.phone.title")}</h2><span className="sub">{t("voice.channels.phone.sub")}</span></div>
          <span className="end"><span className="pill idle">{t("agents.status.comingSoon")}</span></span>
        </div>
        <div className="card-b">
          {numbers === null ? <Loading label={t("common.loading")}><CardSkeleton rows={2} heading={false} /></Loading> : null}
          {numbers && numbers.length === 0 ? <p className="muted vc-small">{t("voice.channels.phone.empty")}</p> : null}
          {numbers && numbers.length > 0 ? (
            <ul className="vc-numbers">
              {numbers.map((number) => (
                <li key={number.id}>
                  <b className="tnum">{number.e164}</b>
                  <span className="muted">{number.label ?? ""}</span>
                  <span>{t(ROLE_KEYS[number.roleId])}</span>
                  <span className={`pill ${number.enabled ? "ok" : "idle"}`}>{number.enabled ? t("voice.channels.on") : t("voice.channels.off")}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <section className="card vc-channel">
        <div className="card-h">
          <span className="vc-channel__mark" aria-hidden><Icon name="i-globe" size={18} /></span>
          <div><h2>{t("voice.channels.widget.title")}</h2><span className="sub">{t("voice.channels.widget.sub")}</span></div>
          <span className="end"><span className="pill idle">{t("agents.status.comingSoon")}</span></span>
        </div>
      </section>
    </div>
  );
}
