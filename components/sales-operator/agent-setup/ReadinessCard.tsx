"use client";

import Link from "next/link";
import { Icon } from "@/components/console/IconSprite";
import { OPTIONAL_TARGET, readinessStepView } from "@/src/api/sales-operator/agent-setup";
import type { AgentReadiness, JumpTarget, ReadinessOptionalKey } from "@/src/api/sales-operator/agent-setup";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * How ready the agent is, as four steps in the order they happen: connect a
 * channel, let the agent learn, confirm what involves money, try it.
 *
 * Setup is light. The agent learns the shop by itself, so the second step is a
 * progress bar, not a task; the owner's own work is the third step, and only
 * for what costs money if it is wrong. Everything else has a working default
 * and sits below, collapsed, with no checkbox: an unticked box reads as
 * something left undone, and none of it is.
 *
 * The score and every state are the server's, computed on request. Nothing here
 * is worked out from what the rest of the page happens to have loaded.
 */
export function ReadinessCard({
  readiness,
  canManage,
  learning,
  onJump,
  onOpenChat,
  onStartLearning,
}: {
  readiness: AgentReadiness | null;
  canManage: boolean;
  /** A "start learning" request is in flight. */
  learning: boolean;
  onJump: (target: JumpTarget) => void;
  onOpenChat: () => void;
  onStartLearning: () => void;
}) {
  const { t, tn } = useI18n();
  if (!readiness) return null;

  const remaining = readiness.items.filter((item) => !item.done).length;
  const channelConnected = readiness.items.find((item) => item.key === "channel_connected")?.done ?? false;

  return (
    <div className="card readiness">
      <div className="card-h">
        <h2>{t("readiness.title")}</h2>
        <span className="sub">{remaining === 0 ? t("readiness.ready") : tn("readiness.stepsLeft", remaining)}</span>
        <div className="end progress readiness__meter">
          <div className="meter" role="img" aria-label={t("readiness.meter", { score: readiness.score })}>
            <i style={{ width: `${Math.max(0, Math.min(100, readiness.score))}%` }} />
          </div>
          <b className="tnum">{readiness.score}%</b>
        </div>
      </div>

      <ol className="readiness__steps">
        {readiness.items.map((item, index) => {
          const view = readinessStepView(item, { channelConnected });
          if (!view) return null;
          const title = t(view.title);
          const text = "plural" in view.text ? tn(view.text.plural, view.text.count) : t(view.text.key, view.text.params);
          const label = t("readiness.jump", { action: t(view.action), title });
          const target = view.target;
          return (
            <li key={item.key} className={item.done ? "done" : ""} data-step={item.key}>
              <span className="readiness__num" aria-hidden>
                {item.done ? <Icon name="i-check" size={14} /> : index + 1}
              </span>
              <div className="readiness__body">
                <b>{title}</b>
                <p>{text}</p>
                {/* The agent's own work: a bar the owner watches, never a box to tick. */}
                {view.progress !== null && !item.done ? (
                  <div className="meter readiness__bar" role="progressbar" aria-label={t("readiness.learning.progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={view.progress}>
                    <i style={{ width: `${view.progress}%` }} />
                  </div>
                ) : null}
              </div>
              {item.done ? (
                <span className="pill ok">{t("readiness.done")}</span>
              ) : !view.actionable ? null : "href" in target ? (
                <Link className="btn sm" href={target.href}>{t(view.action)}</Link>
              ) : "chat" in target ? (
                <button className="btn primary sm" type="button" aria-label={label} onClick={onOpenChat}>{t(view.action)}</button>
              ) : item.key === "learning_done" ? (
                <button className="btn sm" type="button" disabled={!canManage || learning} onClick={onStartLearning}>{t(view.action)}</button>
              ) : (
                <button className="btn sm" type="button" aria-label={label} onClick={() => onJump(target)}>{t(view.action)}</button>
              )}
            </li>
          );
        })}
      </ol>

      {readiness.optional.length > 0 ? (
        <details className="readiness__optional">
          <summary>
            <Icon name="i-chev" size={14} />
            {t("readiness.optional.summary")}
          </summary>
          <p className="muted">{t("readiness.optional.hint")}</p>
          <ul>
            {readiness.optional.map((item) => {
              const known = OPTIONAL_TARGET[item.key as ReadinessOptionalKey];
              if (!known) return null;
              return (
                <li key={item.key} data-optional={item.key}>
                  <span>{t(known.label)}</span>
                  <span className={`pill ${item.usingDefault ? "idle" : "info"}`}>
                    {item.usingDefault ? t("readiness.optional.default") : t("readiness.optional.customised")}
                  </span>
                  <button
                    className="link"
                    type="button"
                    aria-label={t("readiness.jump", { action: t("readiness.optional.adjust"), title: t(known.label) })}
                    onClick={() => onJump(known.target)}
                  >
                    {t("readiness.optional.adjust")}
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
