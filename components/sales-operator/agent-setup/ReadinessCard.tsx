"use client";

import Link from "next/link";
import { Icon } from "@/components/console/IconSprite";
import { readinessItemText } from "@/src/api/sales-operator/agent-setup";
import type { AgentReadiness, BusinessBasicsField, ReadinessTarget } from "@/src/api/sales-operator/agent-setup";

/**
 * How ready the agent is to answer customers, and what is left.
 *
 * The score and every tick come from the server, computed on request; nothing
 * here is worked out from what the rest of the page happens to have loaded, so
 * the card cannot disagree with the server about whether a step is done.
 *
 * An action on this page is a button, not a link: the page scrolls to the card,
 * then points at the one field to fill in. A hash link could only do the first
 * half, and left the person looking at a card wondering which box was meant.
 */
export function ReadinessCard({
  readiness,
  basicsMissing,
  onJump,
}: {
  readiness: AgentReadiness | null;
  /** What the business-basics item is still waiting for, so it can say so. */
  basicsMissing: readonly BusinessBasicsField[];
  onJump: (target: Extract<ReadinessTarget, { section: string }>) => void;
}) {
  if (!readiness) return null;
  const remaining = readiness.items.filter((item) => !item.done).length;

  return (
    <div className="card">
      <div className="card-h">
        <h2>Readiness</h2>
        <span className="sub">
          {remaining === 0 ? "Everything is set up" : `${remaining} step${remaining === 1 ? "" : "s"} left`}
        </span>
        <div className="end progress readiness__meter">
          <div className="meter" role="img" aria-label={`${readiness.score} out of 100`}>
            <i style={{ width: `${Math.max(0, Math.min(100, readiness.score))}%` }} />
          </div>
          <b className="tnum">{readiness.score}%</b>
        </div>
      </div>
      <ul className="checklist">
        {readiness.items.map((item) => {
          const text = readinessItemText(item, { basicsMissing });
          const target = text.target;
          return (
            <li key={item.key} className={item.done ? "done" : ""}>
              <span className="ck">{item.done ? <Icon name="i-check" size={14} /> : null}</span>
              <div><b>{text.title}</b><p>{text.text}</p></div>
              {item.done ? null : "href" in target
                ? <Link className="btn sm" href={target.href}>{text.action}</Link>
                : (
                  <button
                    className="btn sm"
                    type="button"
                    aria-label={`${text.action}: ${text.title}`}
                    onClick={() => onJump(target)}
                  >
                    {text.action}
                  </button>
                )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
