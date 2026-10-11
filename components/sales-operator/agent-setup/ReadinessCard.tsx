"use client";

import Link from "next/link";
import { Icon } from "@/components/console/IconSprite";
import { readinessItemText } from "@/src/api/sales-operator/agent-setup";
import type { AgentReadiness } from "@/src/api/sales-operator/agent-setup";

/**
 * How ready the agent is to answer customers, and what is left.
 *
 * The score and every tick come from the server, computed on request; nothing
 * here is worked out from what the rest of the page happens to have loaded, so
 * the card cannot disagree with the server about whether a step is done.
 */
export function ReadinessCard({ readiness }: { readiness: AgentReadiness | null }) {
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
          const text = readinessItemText(item);
          return (
            <li key={item.key} className={item.done ? "done" : ""}>
              <span className="ck">{item.done ? <Icon name="i-check" size={14} /> : null}</span>
              <div><b>{text.title}</b><p>{text.text}</p></div>
              {item.done ? null : text.href.startsWith("#")
                ? <a className="btn sm" href={text.href}>{text.action}</a>
                : <Link className="btn sm" href={text.href}>{text.action}</Link>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
