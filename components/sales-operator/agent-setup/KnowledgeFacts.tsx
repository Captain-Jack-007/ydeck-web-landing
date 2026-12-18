"use client";

import { useState } from "react";
import { factGroupKey } from "@/src/api/sales-operator/knowledge";
import type { KnowledgeFact } from "@/src/api/sales-operator/knowledge";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * What the agent learned, in the three groups the owner cares about.
 *
 * First, what is waiting to be confirmed because it is about money: the agent
 * does not use a price until the owner says it is right. Then what the low-risk
 * rule approved by itself, each with Undo, so nothing the agent decided alone
 * is hidden. Last, the rest of what is waiting, folded away: it is not money,
 * and it is not urgent.
 *
 * With more than one fact to confirm, "Confirm all" opens one window that lists them all, to be read and
 * confirmed together; each fact keeps its own Confirm, Edit and Reject. The waiting-for-review group has
 * "Approve all" and "Reject all", each with the same window first.
 *
 * Every row carries its fact's id, so "Fix this" in the test chat can land on
 * the exact statement an answer was written from.
 */

/** A long price list proposes hundreds of facts; the first screen shows this many. */
const FIRST_PAGE = 12;

type Actions = {
  onConfirm: (fact: KnowledgeFact) => void;
  onReject: (fact: KnowledgeFact) => void;
  onEdit: (fact: KnowledgeFact) => void;
  onUndo: (fact: KnowledgeFact) => void;
  /** Opens one window listing every fact to confirm, so they can be checked and confirmed together. */
  onConfirmAll: () => void;
  /** The same window for the facts waiting for review: every one listed, then approved or rejected together. */
  onApproveAll: () => void;
  onRejectAll: () => void;
};

export function KnowledgeFacts({
  toConfirm,
  auto,
  other,
  sourceName,
  canManage,
  busy,
  ...actions
}: {
  toConfirm: KnowledgeFact[];
  auto: KnowledgeFact[];
  other: KnowledgeFact[];
  sourceName: (fact: KnowledgeFact) => string;
  canManage: boolean;
  busy: boolean;
} & Actions) {
  const { t, tn } = useI18n();
  if (toConfirm.length + auto.length + other.length === 0) return null;
  const locked = !canManage || busy;

  return (
    <div className="kfacts">
      {toConfirm.length > 0 ? (
        <section className="kfacts__group kfacts__group--confirm" id="knowledge-confirm">
          <header>
            <h3>{t("knowledge.confirm.title")}</h3>
            <span className="pill warn">{tn("knowledge.confirm.count", toConfirm.length)}</span>
            {toConfirm.length > 1 ? (
              <button className="btn primary sm kfacts__all-action" type="button" disabled={locked} onClick={actions.onConfirmAll}>{t("knowledge.confirm.all")}</button>
            ) : null}
            <p>{t("knowledge.confirm.hint")}</p>
          </header>
          <FactList facts={toConfirm} sourceName={sourceName}>
            {(fact) => (
              <>
                <button className="btn primary sm" type="button" disabled={locked} onClick={() => actions.onConfirm(fact)}>{t("knowledge.confirm.action")}</button>
                <button className="btn sm" type="button" disabled={locked} onClick={() => actions.onEdit(fact)}>{t("common.edit")}</button>
                <button className="btn sm danger" type="button" disabled={locked} onClick={() => actions.onReject(fact)}>{t("knowledge.confirm.reject")}</button>
              </>
            )}
          </FactList>
        </section>
      ) : null}

      {auto.length > 0 ? (
        <section className="kfacts__group" id="knowledge-auto">
          <header>
            <h3>{t("knowledge.auto.title")}</h3>
            <p>{t("knowledge.auto.hint")}</p>
          </header>
          <FactList facts={auto} sourceName={sourceName} badge={t("knowledge.auto.label")}>
            {(fact) => (
              <>
                <button className="btn sm" type="button" disabled={locked} onClick={() => actions.onEdit(fact)}>{t("common.edit")}</button>
                <button className="btn sm" type="button" disabled={locked} onClick={() => actions.onUndo(fact)}>{t("knowledge.auto.undo")}</button>
              </>
            )}
          </FactList>
        </section>
      ) : null}

      {other.length > 0 ? (
        <details className="kfacts__group kfacts__more" id="knowledge-other">
          <summary>{t("knowledge.other.title")} <span className="muted tnum">{other.length}</span></summary>
          {other.length > 1 ? (
            <div className="kfacts__bulk">
              <button className="btn sm" type="button" disabled={locked} onClick={actions.onApproveAll}>{t("knowledge.other.all.approve")}</button>
              <button className="btn sm danger" type="button" disabled={locked} onClick={actions.onRejectAll}>{t("knowledge.other.all.reject")}</button>
            </div>
          ) : null}
          <FactList facts={other} sourceName={sourceName}>
            {(fact) => (
              <>
                <button className="btn sm" type="button" disabled={locked} onClick={() => actions.onConfirm(fact)}>{t("knowledge.other.approve")}</button>
                <button className="btn sm" type="button" disabled={locked} onClick={() => actions.onEdit(fact)}>{t("common.edit")}</button>
                <button className="btn sm danger" type="button" disabled={locked} onClick={() => actions.onReject(fact)}>{t("knowledge.confirm.reject")}</button>
              </>
            )}
          </FactList>
        </details>
      ) : null}
    </div>
  );
}

function FactList({
  facts,
  sourceName,
  badge,
  children,
}: {
  facts: KnowledgeFact[];
  sourceName: (fact: KnowledgeFact) => string;
  badge?: string;
  children: (fact: KnowledgeFact) => React.ReactNode;
}) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? facts : facts.slice(0, FIRST_PAGE);
  return (
    <>
      <ul className="kfacts__list">
        {shown.map((fact) => (
          <li key={fact.id} id={`fact-${fact.id}`}>
            <div className="kfacts__text">
              {fact.value}
              {badge ? <span className="kfacts__badge">{badge}</span> : null}
            </div>
            <div className="kfacts__meta">
              <span>{t(factGroupKey(fact))}</span>
              <span>{t("knowledge.fact.from", { source: sourceName(fact) })}</span>
            </div>
            <div className="kfacts__acts">{children(fact)}</div>
          </li>
        ))}
      </ul>
      {!all && facts.length > FIRST_PAGE ? (
        <button className="link kfacts__all" type="button" onClick={() => setAll(true)}>
          {t("knowledge.facts.showAll", { count: facts.length })}
        </button>
      ) : null}
    </>
  );
}
