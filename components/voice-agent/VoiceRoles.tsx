"use client";

import Link from "next/link";
import { Icon } from "@/components/console/IconSprite";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { useVoiceAgent } from "@/components/voice-agent/VoiceAgentProvider";
import { outcomeKey, ROLE_KEYS, ROLE_TEXT_KEYS } from "@/components/voice-agent/words";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/** The two jobs Voice Agent can do on a call, and what each one leaves behind. */
export function VoiceRoles() {
  const { t } = useI18n();
  const { hasPermission } = useWorkspace();
  const { status, load, reload } = useVoiceAgent();
  if (load === "loading" && !status) return <Loading label={t("common.loading")}><div className="cards-2"><CardSkeleton rows={4} /><CardSkeleton rows={4} /></div></Loading>;
  if (!status) {
    return <div className="alert crit" role="alert"><Icon name="i-alert" /><div><p>{t("voice.unavailable.text")}</p></div><button type="button" className="btn sm" onClick={reload}>{t("common.tryAgain")}</button></div>;
  }
  return (
    <>
      <div className="page-h vc-page-h">
        <div><p>{t("voice.roles.intro")}</p></div>
        {hasPermission("voice.settings.manage") ? <div className="end"><Link className="btn" href="/voice-agent/settings"><Icon name="i-sliders" />{t("voice.roles.changeDefault")}</Link></div> : null}
      </div>
      <div className="cards-2">
        {status.roles.map((role) => (
          <section key={role.id} className={`card vc-role${role.id === status.defaultRole ? " vc-role--default" : ""}`}>
            <div className="card-h">
              <span className="vc-role__mark" aria-hidden><Icon name={role.id === "sales" ? "i-lead" : "i-person"} size={18} /></span>
              <h2>{t(ROLE_KEYS[role.id])}</h2>
              {role.id === status.defaultRole ? <span className="end"><span className="pill ok">{t("voice.roles.default")}</span></span> : null}
            </div>
            <div className="card-b">
              <p className="vc-role__text">{t(ROLE_TEXT_KEYS[role.id])}</p>
              <h3 className="vc-sub">{t("voice.roles.outcomes")}</h3>
              <ul className="vc-outcomes">
                {role.outcomes.map((outcome) => {
                  const key = outcomeKey(outcome);
                  return <li key={outcome}><Icon name="i-check" size={14} />{key ? t(key) : outcome}</li>;
                })}
              </ul>
            </div>
          </section>
        ))}
      </div>
      <section className="card vc-note-card">
        <div className="card-b">
          <Icon name="i-info" />
          <p>{t("voice.roles.perNumber")}</p>
        </div>
      </section>
    </>
  );
}
