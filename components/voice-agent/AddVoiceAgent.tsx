"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { ConfirmDialog } from "@/components/ui";
import { addVoiceAgentErrorKey } from "@/components/voice-agent/words";
import { useI18n } from "@/src/providers/i18n-provider";
import { useVoiceAgent } from "@/src/providers/voice-agent-provider";

/**
 * Adds Voice Agent to the workspace, then opens it. Owners get the button; members are told who can add it, since
 * the server would refuse them.
 */
export function AddVoiceAgentButton({ primary = true, openAfter = true }: { primary?: boolean; openAfter?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const { add, change, changeError, canManage } = useVoiceAgent();
  const errorKey = addVoiceAgentErrorKey(changeError);

  if (!canManage) return <p className="agent-card__note">{t("voiceAdd.ownerOnly")}</p>;

  const onClick = async () => {
    if (await add() && openAfter) router.push("/voice-agent");
  };

  return (
    <>
      <button className={primary ? "btn primary" : "btn"} type="button" disabled={change !== null} onClick={() => void onClick()}>
        <Icon name="i-plus" /> {t(change === "adding" ? "voiceAdd.adding" : "voiceAdd.action")}
      </button>
      {errorKey ? <p className="agent-card__note" role="alert">{t(errorKey)}</p> : null}
    </>
  );
}

/** What Voice Agent's own pages show before the workspace has added it. */
export function VoiceAgentNotAdded() {
  const { t } = useI18n();
  return (
    <div className="card so-next" data-state="not-added">
      <span className="so-next__mark" aria-hidden><Icon name="i-wave" /></span>
      <div className="so-next__copy">
        <h2>{t("voiceAdd.title")}</h2>
        <p>{t("voiceAdd.text")}</p>
      </div>
      <AddVoiceAgentButton openAfter={false} />
    </div>
  );
}

/**
 * Removes Voice Agent from the workspace, after a confirmation. It leaves the sidebar; its settings and call
 * history stay, so adding it again picks up where the team left off.
 */
export function RemoveVoiceAgent() {
  const { t } = useI18n();
  const router = useRouter();
  const { remove, change, changeError, canManage } = useVoiceAgent();
  const [open, setOpen] = useState(false);
  if (!canManage) return null;

  const confirm = async () => {
    if (await remove()) {
      setOpen(false);
      router.push("/agents");
    }
  };

  return (
    <section className="card">
      <div className="card-h"><h2>{t("voiceRemove.title")}</h2></div>
      <div className="card-b vc-remove">
        <p className="muted vc-small">{t("voiceRemove.text")}</p>
        <button type="button" className="btn danger" disabled={change !== null} onClick={() => setOpen(true)}>{t("voiceRemove.action")}</button>
        {changeError && !open ? <p className="agent-card__note" role="alert">{t("voiceRemove.error")}</p> : null}
      </div>
      <ConfirmDialog
        open={open}
        title={t("voiceRemove.confirmTitle")}
        confirmLabel={t("voiceRemove.action")}
        cancelLabel={t("common.cancel")}
        busy={change === "removing"}
        onConfirm={() => void confirm()}
        onCancel={() => setOpen(false)}
      >
        <p>{t("voiceRemove.confirmText")}</p>
        {changeError ? <p role="alert">{t("voiceRemove.error")}</p> : null}
      </ConfirmDialog>
    </section>
  );
}
