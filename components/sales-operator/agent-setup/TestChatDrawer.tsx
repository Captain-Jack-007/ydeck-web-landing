"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import * as agentSetupApi from "@/src/api/sales-operator/agent-setup";
import type { AgentTestResponse, TestCustomerLanguage, TestFailure } from "@/src/api/sales-operator/agent-setup";
import { displayGroupKey } from "@/src/api/sales-operator/knowledge";
import type { MessageKey } from "@/src/i18n/keys";
import { formatDateTime } from "@/src/lib/format";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * "Try your agent": a customer chat beside the page.
 *
 * The owner writes as a customer; the answer is what the agent would send on a
 * channel, from approved knowledge only. The server keeps the conversation, so
 * a follow-up is read with what came before and the agent's one clarifying
 * question works as it does in a real chat. Nothing is ever sent to a customer.
 *
 * It is a drawer, not a card, because trying and fixing go together: it stays
 * open while the owner scrolls the page and changes a setting or a fact, and
 * the next message shows whether that helped. For the same reason it keeps its
 * conversation while closed.
 *
 * Under each answer is what it was based on, with "Fix this" on each fact. An
 * answer the owner does not like is only useful if it says which fact to change.
 */

export type FixTarget = { factId: string } | { sourceId: string } | { setting: "holding" };

type Turn = { id: number; question: string; answer: AgentTestResponse | null; failure: TestFailure | null };

const LANGUAGE_OPTIONS: { value: TestCustomerLanguage; label: MessageKey }[] = [
  { value: "auto", label: "chat.language.auto" },
  { value: "uz-Latn", label: "common.language.uzLatn" },
  { value: "uz-Cyrl", label: "common.language.uzCyrl" },
  { value: "ru", label: "common.language.ru" },
  { value: "en", label: "common.language.en" },
];

const EXAMPLES: MessageKey[] = ["chat.empty.example1", "chat.empty.example2", "chat.empty.example3"];

export function TestChatDrawer({
  open,
  workspaceId,
  canTest,
  allowance,
  focusSignal,
  onClose,
  onTested,
  onFix,
}: {
  open: boolean;
  workspaceId: string | null;
  canTest: boolean;
  /** Today's test messages as the page last loaded them, shown until an answer brings a newer count. */
  allowance: { limit: number; remaining: number } | null;
  /** Changes when the composer should take focus again: on opening, and after a "Fix this" edit is saved. */
  focusSignal: number;
  onClose: () => void;
  /** A test moves the readiness score, so the page reloads it. */
  onTested: () => void;
  onFix: (target: FixTarget) => void;
}) {
  const { t, tn, locale } = useI18n();
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [language, setLanguage] = useState<TestCustomerLanguage>("auto");
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open) input.current?.focus({ preventScroll: true }); }, [open, focusSignal]);

  useEffect(() => {
    const node = thread.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [turns]);

  // Escape closes it only while focus is inside: the page behind has dialogs of its own.
  const onKeyDown = (event: React.KeyboardEvent) => { if (event.key === "Escape") onClose(); };

  const send = useCallback(async (text: string) => {
    const question = text.trim();
    if (!workspaceId || !question || busy) return;
    const id = Date.now();
    setBusy(true);
    setMessage("");
    setTurns((previous) => [...previous, { id, question, answer: null, failure: null }]);
    const settle = (patch: Partial<Turn>) => setTurns((previous) => previous.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)));
    try {
      const answer = await agentSetupApi.testAgent(workspaceId, { message: question, sessionId, customerLanguage: language });
      settle({ answer });
      setSessionId(answer.sessionId);
      setRemaining(answer.testsRemainingToday);
      onTested();
    } catch (error) {
      const failure = agentSetupApi.testFailure(error);
      settle({ failure });
      if (failure.kind === "limit") {
        setLimitReached(true);
        setRemaining(0);
      } else {
        // The question goes back in the box: the test did not run, so the
        // person should not have to type it again to retry.
        setMessage((current) => current || question);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, language, onTested, sessionId, workspaceId]);

  const startOver = () => {
    // Forgotten on the server too. If that fails the next message simply starts
    // a new conversation, which is all the person asked for.
    if (workspaceId && sessionId) void agentSetupApi.resetAgentTest(workspaceId, sessionId).catch(() => {});
    setSessionId(null);
    setTurns([]);
    setMessage("");
    input.current?.focus();
  };

  const left = remaining ?? allowance?.remaining ?? null;
  const locked = !canTest || busy || limitReached;

  return (
    <aside className="chat-drawer" aria-label={t("chat.title")} hidden={!open} onKeyDown={onKeyDown}>
      <header className="chat-drawer__head">
        <div>
          <h2>{t("chat.title")}</h2>
          <p>
            <Icon name="i-shield" size={13} />
            {t("chat.nothingSent")}
            {left !== null ? <span className="tnum chat-drawer__left">{t("chat.allowance", { left, limit: allowance?.limit ?? agentSetupApi.DAILY_TEST_LIMIT })}</span> : null}
          </p>
        </div>
        <button className="icon-btn" type="button" aria-label={t("chat.close")} onClick={onClose}>
          <Icon name="i-x" size={16} />
        </button>
      </header>

      <div className="chat-drawer__bar">
        <label htmlFor="chat-language">{t("chat.language.label")}</label>
        <select className="input" id="chat-language" value={language} onChange={(event) => setLanguage(event.target.value as TestCustomerLanguage)}>
          {LANGUAGE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
        </select>
        <button className="btn sm" type="button" disabled={turns.length === 0 || busy} onClick={startOver}>
          <Icon name="i-refresh" size={14} />{t("chat.new")}
        </button>
      </div>

      <div className="chat-drawer__thread" ref={thread} aria-live="polite">
        {turns.length === 0 ? (
          <div className="chat-drawer__empty">
            <div className="empty-mark"><Icon name="i-chat" /></div>
            <b>{t("chat.empty.title")}</b>
            <p>{t("chat.empty.text")}</p>
            <div className="chat-drawer__examples">
              {EXAMPLES.map((key) => (
                <button key={key} className="chip" type="button" disabled={locked} onClick={() => void send(t(key))}>{t(key)}</button>
              ))}
            </div>
          </div>
        ) : null}

        {turns.map((turn) => (
          <div className="chat-drawer__turn" key={turn.id}>
            <div className="m in">{turn.question}<span className="meta">{t("chat.you")}</span></div>
            {turn.failure ? renderFailure(turn.failure) : turn.answer === null ? (
              <div className="m sys">{t("chat.writing")}</div>
            ) : renderAnswer(turn.answer)}
          </div>
        ))}
      </div>

      <div className="composer chat-drawer__composer" id="field-test">
        <input
          ref={input}
          className="input"
          value={message}
          maxLength={2000}
          placeholder={canTest ? t("chat.placeholder") : t("chat.placeholder.viewOnly")}
          aria-label={t("chat.input")}
          disabled={locked}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && message.trim()) {
              event.preventDefault();
              void send(message);
            }
          }}
        />
        <button className="btn primary" type="button" disabled={locked || !message.trim()} onClick={() => void send(message)}>
          {t("chat.send")}
        </button>
      </div>
    </aside>
  );

  // Plain functions, not components: a component declared in here would be a
  // new one on every render, and the "Based on" disclosure would close itself
  // each time a message arrived.
  function renderFailure(failure: TestFailure) {
    if (failure.kind === "limit") {
      return (
        <div className="chat-drawer__state" role="alert">
          <Icon name="i-clock" size={16} />
          <div>
            <b>{failure.limit ? t("chat.limit.title", { limit: failure.limit }) : t("chat.limit.titleNoLimit")}</b>
            <p>{failure.resetsAt ? t("chat.limit.resets", { time: formatDateTime(failure.resetsAt, locale) }) : t("chat.limit.tomorrow")}</p>
          </div>
        </div>
      );
    }
    // A sentence in the page's own type, never the thread's monospace system
    // line: this is the server explaining itself to a person.
    return (
      <div className="chat-drawer__state" role="alert">
        <Icon name="i-alert" size={16} />
        <div>
          <b>{t("chat.error.title")}</b>
          <p>{failure.kind === "known" ? t(failure.key) : failure.kind === "server" ? failure.message : t("chat.error.generic")}</p>
        </div>
      </div>
    );
  }

  function renderAnswer(answer: AgentTestResponse) {
    const fix = onFix;
    const sources = [...new Set([...answer.sourcesUsed.map((source) => source.name), ...answer.passagesUsed.map((passage) => passage.sourceName), ...answer.factsUsed.flatMap((fact) => fact.sources.map((source) => source.name))])];
    return (
      <>
        {answer.reply ? (
          <div className="m agent">{answer.reply}<span className="meta">{t("chat.agent")}</span></div>
        ) : answer.decision !== "spam" ? (
          <div className="m sys">{t("chat.noReply")}</div>
        ) : null}

        {answer.decision === "spam" ? (
          <p className="chat-drawer__note chat-drawer__note--idle"><Icon name="i-shield" size={14} /><span>{t("chat.spam")}</span></p>
        ) : null}
        {answer.decision === "clarifying_question" ? (
          <p className="chat-drawer__note"><Icon name="i-info" size={14} /><span>{t("chat.clarifying")}</span></p>
        ) : null}
        {answer.decision === "flagged" ? (
          <p className="chat-drawer__note chat-drawer__note--warn">
            <Icon name="i-alert" size={14} />
            <span>
              <b>{t("chat.flagged", { reason: t(agentSetupApi.flagReasonKey(answer.wouldFlag?.reasonCode)) })}</b>
              {t("chat.flagged.holding")}{" "}
              <button className="link" type="button" onClick={() => fix({ setting: "holding" })}>{t("chat.fix.setting")}</button>
            </span>
          </p>
        ) : null}

        {answer.decision === "replied" ? (
          sources.length > 0 || answer.factsUsed.length > 0 ? (
            <details className="chat-drawer__based">
              <summary>
                <Icon name="i-chev" size={12} />
                {t("chat.based", { sources: sources.join(", ") || t("common.businessProfile") })}
                {answer.factsUsed.length > 0 ? <span> · {tn("chat.based.facts", answer.factsUsed.length)}</span> : null}
              </summary>
              <ul>
                {answer.factsUsed.map((fact) => (
                  <li key={fact.id}>
                    <span className="chat-drawer__fact">{fact.text}</span>
                    <span className="chat-drawer__factmeta">
                      {t(displayGroupKey(fact.category))}
                      <button className="link" type="button" onClick={() => fix({ factId: fact.id })}>{t("chat.fix")}</button>
                    </span>
                  </li>
                ))}
                {/* Written from a source's own text: there is no single fact to fix, so the source is the place. */}
                {answer.passagesUsed.map((passage) => (
                  <li key={passage.sourceId}>
                    <span className="chat-drawer__fact">{passage.sourceName}</span>
                    <span className="chat-drawer__factmeta">
                      {tn("chat.based.text", passage.count)}
                      <button className="link" type="button" onClick={() => fix({ sourceId: passage.sourceId })}>{t("chat.fix.source")}</button>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="chat-drawer__cost">
                {answer.wouldCharge.credits > 0 ? tn("chat.cost", answer.wouldCharge.credits) : t("chat.cost.free")}
              </p>
            </details>
          ) : (
            <p className="chat-drawer__note"><Icon name="i-info" size={14} /><span>{t("chat.based.none")}</span></p>
          )
        ) : null}
      </>
    );
  }
}
