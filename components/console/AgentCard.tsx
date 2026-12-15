"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, AudioLines, Bot, CircleDashed, Laptop, LineChart, Building2, Wallet, Settings2 } from "lucide-react";
import type { AgentDefinition, AgentStatus } from "@/src/lib/agents";
import { useI18n } from "@/src/providers/i18n-provider";

const ICONS: Record<string, typeof Bot> = {
  "sales-operator": Bot,
  "voice-agent": AudioLines,
  desktop: Laptop,
  report: LineChart,
  "company-intelligence": Building2,
  finance: Wallet,
  operations: Settings2,
};

/**
 * One agent, rendered the same way everywhere. Status is passed in rather than
 * derived here so the card stays presentational and future agents reuse it
 * without touching this file.
 *
 * Status is communicated by badge text as well as colour, so it survives
 * greyscale and colour-blind viewing. It uses the console's own card and pill,
 * as Home does.
 */
const PILL: Record<string, string> = { active: "ok", attention: "warn", setup: "info", neutral: "idle" };

export function AgentCard({ agent, status, action }: {
  agent: AgentDefinition;
  status: AgentStatus;
  /** A button in the card's foot, such as Add, for an agent the workspace hasn't added. The card is then not a link. */
  action?: ReactNode;
}) {
  const { t, tm } = useI18n();
  const Icon = ICONS[agent.id] ?? CircleDashed;
  const name = tm(agent.name);
  const label = t("agents.card", { name, status: t(status.label) });
  const unavailable = agent.availability === "coming_soon" || !agent.href;

  const body = (
    <>
      <span className="agent-card__top">
        <span className="agent-card__icon" aria-hidden>
          <Icon size={20} />
        </span>
        <span className={`pill ${PILL[status.tone] ?? "idle"}`}>{t(status.label)}</span>
      </span>
      <span className="agent-card__body">
        <strong className="agent-card__name">{name}</strong>
        <span className="agent-card__description">{t(agent.description)}</span>
      </span>
      {status.detail || !unavailable ? (
        <span className="agent-card__foot">
          {status.detail ? <span className="agent-card__meta">{tm(status.detail)}</span> : <span />}
          {unavailable ? null : (
            <span className="agent-card__action" aria-hidden>
              {t("agents.open")} <ArrowRight size={15} />
            </span>
          )}
        </span>
      ) : null}
    </>
  );

  if (action) {
    return (
      <article className="card agent-card agent-card--to-add" aria-label={label}>
        <span className="agent-card__top">
          <span className="agent-card__icon" aria-hidden>
            <Icon size={20} />
          </span>
          <span className={`pill ${PILL[status.tone] ?? "idle"}`}>{t(status.label)}</span>
        </span>
        <span className="agent-card__body">
          <strong className="agent-card__name">{name}</strong>
          <span className="agent-card__description">{t(agent.description)}</span>
        </span>
        <div className="agent-card__foot agent-card__foot--action">{action}</div>
      </article>
    );
  }

  if (unavailable) {
    return (
      <article className="card agent-card agent-card--unavailable" aria-label={label}>
        {body}
      </article>
    );
  }

  return (
    <Link className="card agent-card" href={agent.href!} aria-label={label}>
      {body}
    </Link>
  );
}
