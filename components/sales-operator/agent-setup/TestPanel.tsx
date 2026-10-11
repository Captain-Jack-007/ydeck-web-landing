"use client";

import { useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import * as agentSetupApi from "@/src/api/sales-operator/agent-setup";
import type { AgentTestResponse } from "@/src/api/sales-operator/agent-setup";
import { formatDateTime } from "@/src/lib/format";

/**
 * Try the agent.
 *
 * A dry run: the server writes an answer from approved knowledge and never
 * sends, queues or stores it, so nothing here can reach a customer. A real
 * conversation's greeting and disclosure are not applied to a test.
 *
 * The exchange is kept in this component only. It is not a conversation, so
 * leaving the page forgets it, which is what a scratchpad should do.
 */

type Exchange = {
  id: number;
  question: string;
  answer: AgentTestResponse | null;
  error: string | null;
  /** What went wrong, in a few words. The daily limit is not the agent failing to answer. */
  errorTitle?: string;
};

export function TestPanel({
  workspaceId,
  canTest,
  onTested,
}: {
  workspaceId: string | null;
  canTest: boolean;
  /** A test moves the readiness score, so the page reloads it. */
  onTested: () => void;
}) {
  const [message, setMessage] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limitReached, setLimitReached] = useState<string | null>(null);

  const send = async () => {
    const question = message.trim();
    if (!workspaceId || !question || busy) return;
    const id = Date.now();
    setBusy(true);
    setMessage("");
    setExchanges((previous) => [...previous, { id, question, answer: null, error: null }]);
    const settle = (patch: Partial<Exchange>) => setExchanges(
      (previous) => previous.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    );
    try {
      const answer = await agentSetupApi.testAgent(workspaceId, question);
      settle({ answer });
      setRemaining(answer.testsRemainingToday);
      onTested();
    } catch (error) {
      const limit = agentSetupApi.testLimitDetails(error);
      if (limit) {
        const title = limit.limit ? `Today's ${limit.limit} test messages are used up.` : "Today's test messages are used up.";
        const text = limit.resetsAt ? `More are available from ${formatDateTime(limit.resetsAt)}.` : "More are available tomorrow.";
        setLimitReached(`${title} ${text}`);
        setRemaining(0);
        settle({ error: text, errorTitle: title });
      } else if (error instanceof YDeckApiError && error.status === 403) {
        settle({ error: "Only owners and admins can test the agent." });
      } else {
        // The question goes back in the box: the test did not run, so the
        // person should not have to type it again to retry.
        setMessage((current) => current || question);
        settle({ error: error instanceof YDeckApiError ? error.message : "The test did not run. Try again." });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" id="test">
      <div className="card-h">
        <h2>Try the agent</h2>
        <span className="sub">
          {remaining === null ? "Nothing is sent to customers" : `${remaining} test message${remaining === 1 ? "" : "s"} left today`}
        </span>
      </div>

      <div className="test-chat" aria-live="polite">
        {exchanges.length === 0 ? (
          <p className="muted test-chat__empty">
            Ask what a customer would ask, for example &ldquo;How much is delivery?&rdquo;. You see the answer and what it was written from.
          </p>
        ) : null}

        {exchanges.map((exchange) => (
          <div className="test-chat__turn" key={exchange.id}>
            <div className="m in">{exchange.question}<span className="meta">You, as a customer</span></div>

            {exchange.error ? (
              // A sentence in the page's own type, not the thread's monospace
              // system line: this is the server explaining itself to a person.
              <p className="test-chat__note test-chat__note--warn test-chat__note--error" role="alert">
                <Icon name="i-alert" size={14} />
                <span><b>{exchange.errorTitle ?? "The agent did not answer."}</b> {exchange.error}</span>
              </p>
            ) : exchange.answer === null ? (
              <div className="m sys">Sales Agent is writing…</div>
            ) : (
              <>
                {exchange.answer.reply ? (
                  <div className="m agent">{exchange.answer.reply}<span className="meta">Sales Agent</span></div>
                ) : (
                  <div className="m sys">The agent would not reply to this.</div>
                )}

                {exchange.answer.escalate ? (
                  <p className="test-chat__note test-chat__note--warn">
                    <Icon name="i-alert" size={14} />
                    <span>
                      In a real conversation this would be flagged for your team
                      {exchange.answer.reasonText ? `: ${exchange.answer.reasonText}` : "."}
                    </span>
                  </p>
                ) : null}

                {exchange.answer.factsUsed.length > 0 ? (
                  <div className="test-chat__used">
                    <b>Written from</b>
                    <ul>
                      {exchange.answer.factsUsed.map((fact) => (
                        <li key={fact.id}>
                          {fact.text}
                          {fact.sources.length ? <span className="muted"> · {fact.sources.map((source) => source.name).join(", ")}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : exchange.answer.sourcesUsed.length > 0 ? (
                  <p className="test-chat__note">
                    <Icon name="i-info" size={14} />
                    <span>Written from {exchange.answer.sourcesUsed.map((source) => source.name).join(", ")}.</span>
                  </p>
                ) : exchange.answer.reply && !exchange.answer.escalate ? (
                  <p className="test-chat__note">
                    <Icon name="i-info" size={14} />
                    <span>No approved answer was used for this reply.</span>
                  </p>
                ) : null}
              </>
            )}
          </div>
        ))}
      </div>

      <div className="composer" id="field-test">
        <input
          className="input"
          value={message}
          maxLength={2000}
          placeholder={canTest ? "Write a customer's question" : "Only owners and admins can test the agent"}
          aria-label="Test message"
          disabled={!canTest || busy || limitReached !== null}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && message.trim()) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <button
          className="btn primary"
          type="button"
          disabled={!canTest || busy || limitReached !== null || !message.trim()}
          onClick={() => void send()}
        >
          Ask
        </button>
      </div>
    </div>
  );
}
