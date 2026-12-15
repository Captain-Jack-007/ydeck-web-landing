"use client";

import { useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import type { CustomerQuestion } from "@/src/api/sales-operator/knowledge";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * Questions customers asked that the agent could not answer.
 *
 * Each comes here once: when another customer asks the same thing, its count
 * goes up instead. The owner answers in their own words and the agent learns
 * from the answer, so the next customer gets it. Anything about money still
 * waits in "To confirm" above until the owner confirms it. Skip removes a
 * question the agent should not answer.
 */
export function CustomerQuestions({
  questions,
  canManage,
  busy,
  onAnswer,
  onSkip,
}: {
  questions: CustomerQuestion[];
  canManage: boolean;
  busy: string | null;
  onAnswer: (question: CustomerQuestion, text: string) => Promise<boolean>;
  onSkip: (question: CustomerQuestion) => void;
}) {
  const { t, tn } = useI18n();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const locked = !canManage || busy !== null;

  return (
    <div className="card" id="customer-questions">
      <div className="card-h">
        <h2>{t("questions.title")}</h2>
        {questions.length > 0 ? <span className="pill warn">{tn("questions.count", questions.length)}</span> : null}
      </div>
      <p className="cquestions__hint">{t(questions.length === 0 ? "questions.empty" : "questions.hint")}</p>
      {questions.length > 0 ? (
        <div className="kfacts cquestions">
          {questions.map((question) => {
            const draft = drafts[question.id] ?? "";
            const field = `question-${question.id}`;
            return (
              <section key={question.id} id={field} className="kfacts__group">
                <header>
                  <h3>
                    {question.kind === "follow_up" ? <span className="cquestions__kind">{t("questions.followUp")}</span> : null}
                    {question.text}
                  </h3>
                  {question.askedCount > 1 ? <span className="pill">{tn("questions.asked", question.askedCount)}</span> : null}
                </header>
                <label className="sr-only" htmlFor={`${field}-answer`}>{t("questions.answerLabel")}</label>
                <textarea
                  className="input"
                  id={`${field}-answer`}
                  rows={2}
                  maxLength={20_000}
                  value={draft}
                  disabled={locked}
                  placeholder={t("questions.placeholder")}
                  onChange={(event) => setDrafts((current) => ({ ...current, [question.id]: event.target.value }))}
                />
                <div className="cquestions__acts">
                  <button
                    className="btn primary sm"
                    type="button"
                    disabled={locked || !draft.trim()}
                    onClick={() => void onAnswer(question, draft.trim()).then((ok) => {
                      if (ok) setDrafts((current) => { const next = { ...current }; delete next[question.id]; return next; });
                    })}
                  >
                    {busy === `question:${question.id}` ? t("questions.saving") : t("questions.answer")}
                  </button>
                  <button className="btn sm" type="button" disabled={locked} onClick={() => onSkip(question)}>
                    <Icon name="i-x" size={12} /> {t("questions.skip")}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
