"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import * as conversationsApi from "@/src/api/sales-operator/conversations";
import type {
  ConversationDetail,
  ConversationListItem,
  SalesMessage,
} from "@/src/api/sales-operator/conversations";
import { YDeckApiError } from "@/src/api/client";
import { CONVERSATION_POLL_MS, useConversationUpdates } from "@/src/hooks/useConversationUpdates";
import { useAuth } from "@/src/providers/auth-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { notFound } from "next/navigation";
import { initials } from "@/src/lib/initials";
import { formatDateTime } from "@/src/lib/format";
import { isReadyToBuy, lostReasonLabel } from "@/src/api/sales-operator/leads";

/**
 * Conversations, ported from V.conversations() in
 * docs/redesign/ydeck-console.html and wired to the routes that exist today
 * (docs/server-contract/routes.md).
 *
 * Deliberately absent, each waiting on a server item rather than faked:
 *   - search and the assignee filter (server 2.2)
 *   - read state and per-user unread (2.5)
 *   - "Why the agent stopped" and the agent trail (2.1, 2.8) — rendered only
 *     if the detail response carries an escalation, which it does not yet
 *   - live updates (2.7): this polls, through one hook
 *
 * "Needs a person" comes from the server's own `needsAttention`. It is never
 * derived in the client from message text.
 *
 * Spam is the agent's call: it marks the conversation and sends nothing. Those
 * conversations are closed, so they have a filter of their own, and "Not spam"
 * returns one to the inbox and has the agent answer it.
 */

type Filter = "all" | "human" | "agent" | "spam";

const FILTERS: [Filter, string][] = [["all", "All"], ["human", "Needs you"], ["agent", "Agent"], ["spam", "Spam"]];

const CONFLICT_MESSAGE = "Someone else just changed this. Reload to see the latest.";

function relativeTime(iso: string | null) {
  if (!iso) return "";
  const delta = Date.now() - Date.parse(iso);
  if (!Number.isFinite(delta)) return "";
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

function displayName(item: ConversationListItem) {
  return item.customer.displayName || item.customer.username || "Customer";
}

/** Who sent a message, for the label under the bubble. */
function authorLabel(message: SalesMessage, you: string) {
  if (message.actor === "customer") return "Customer";
  // The "we'll get back to you" text is a template sent in place of a reply,
  // not something the agent wrote for this customer, and is labelled as such.
  if (message.actor === "ai_agent" && message.purpose === "handoff_notice") return "Sales Agent · automatic message";
  if (message.actor === "ai_agent") return "Sales Agent";
  if (message.actor === "system") return "System";
  return message.author?.user?.displayName ?? you;
}

function bubbleClass(message: SalesMessage) {
  if (message.kind === "system_event" || message.actor === "system") return "sys";
  if (message.actor === "customer") return "in";
  if (message.actor === "ai_agent") return "agent";
  return "human";
}

export function ConversationsView() {
  const { user } = useAuth();
  const { workspace, status: workspaceStatus, hasPermission } = useWorkspace();
  const { connections, canManage } = useSalesOperatorChannels();
  const workspaceId = workspace?.id ?? null;
  const you = user?.displayName?.trim() || "you";


  const [filter, setFilter] = useState<Filter>("all");
  const [items, setItems] = useState<ConversationListItem[]>([]);
  const [listStatus, setListStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);

  const query = useMemo(() => (
    // The server has no derived `state` filter yet, so "needs you" uses the
    // flag it does expose and "agent" is the complement, filtered client-side
    // over the page we already have.
    filter === "human"
      ? { needsAttention: true, limit: 30 }
      : filter === "spam" ? { status: "spam" as const, limit: 30 } : { limit: 30 }
  ), [filter]);

  const loadList = useCallback(async () => {
    if (!workspaceId) return;
    const response = await conversationsApi.listConversations(workspaceId, query);
    setItems(response.conversations);
    setNextCursor(response.page.nextCursor);
    setListStatus("ready");
    setCurrentId((current) => current ?? response.conversations[0]?.id ?? null);
  }, [query, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    setListStatus("loading");
    loadList().catch(() => setListStatus("error"));
  }, [loadList, workspaceId]);

  const loadDetail = useCallback(async () => {
    if (!workspaceId || !currentId) return;
    const response = await conversationsApi.getConversation(workspaceId, currentId);
    setDetail(response);
  }, [currentId, workspaceId]);

  useEffect(() => {
    setDetail(null);
    setDraft("");
    loadDetail().catch(() => setDetail(null));
  }, [loadDetail]);

  // Opening a conversation marks it read for this person. Failures are
  // swallowed: a lingering unread badge is a smaller problem than an error
  // banner over the thread someone is trying to read.
  useEffect(() => {
    if (!workspaceId || !currentId) return;
    conversationsApi.markConversationRead(workspaceId, currentId)
      .then(() => loadList())
      .catch(() => {});
  }, [currentId, loadList, workspaceId]);

  // Polling, not live events: the server has no Sales events yet.
  useConversationUpdates(loadList, { intervalMs: CONVERSATION_POLL_MS.list, enabled: Boolean(workspaceId) });
  useConversationUpdates(loadDetail, { intervalMs: CONVERSATION_POLL_MS.thread, enabled: Boolean(currentId) });

  useEffect(() => {
    const node = messagesRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [detail?.messages.length, currentId]);

  /** Run a write, turning a revision conflict into a reload rather than a retry. */
  const run = useCallback(async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setNotice(null);
    try {
      await action();
      await Promise.all([loadList(), loadDetail()]);
    } catch (error) {
      if (error instanceof YDeckApiError && error.status === 409) {
        setNotice(CONFLICT_MESSAGE);
        await Promise.all([loadList(), loadDetail()]);
      } else if (error instanceof YDeckApiError && error.status === 403) {
        // Someone else holds the conversation, or this person may not reply at
        // all. Reload so the header shows who has it rather than leaving a
        // Send button that will keep failing.
        setNotice("Someone else has taken this conversation over. Take it over to reply.");
        await Promise.all([loadList(), loadDetail()]);
      } else {
        setNotice(error instanceof YDeckApiError ? error.message : "That didn't work. Try again.");
      }
    } finally {
      setBusy(null);
    }
  }, [loadDetail, loadList]);

  const visible = items.filter((item) => {
    if (filter === "spam") return item.status === "spam";
    // The unfiltered list still returns spam; it belongs under its own filter.
    if (item.status === "spam") return false;
    return filter === "all" ? true : filter === "human" ? item.needsAttention : !item.needsAttention;
  });

  const conversation = detail?.conversation ?? null;
  const current = items.find((item) => item.id === currentId) ?? null;
  const isSpam = (conversation?.status ?? current?.status) === "spam";
  const intent = conversationsApi.intentLabel(conversation?.detectedIntent);
  // Only the person holding the conversation may send. An admin can take it
  // over first; nobody types into someone else's conversation.
  const heldByMe = Boolean(conversation?.manualTakeoverActive && conversation.assignedManagerId === user?.id);
  const heldBySomeoneElse = Boolean(
    conversation?.manualTakeoverActive && conversation.assignedManagerId && conversation.assignedManagerId !== user?.id,
  );

  /**
   * Meta closes the window to reply 24 hours after the customer's last
   * message. Saying so before someone types is far better than letting the
   * send fail: the text is already written by then, and the reason arrives as
   * a delivery error rather than an explanation.
   *
   * Absent replyWindow means unknown, which is not the same as closed — a
   * Telegram channel has no window at all — so it never blocks sending.
   */
  const replyWindow = detail?.replyWindow;
  const windowClosed = replyWindow ? replyWindow.isOpen === false : false;

  /**
   * Viewers have no access to conversations.
   *
   * Hiding the nav item is not enough — the URL is still typed, pasted and
   * bookmarked. This sits below every hook on purpose: notFound() throws, and
   * throwing above a useState would leave the render with fewer hooks than the
   * one before it.
   *
   * Checked only once the workspace has resolved, because permissions are
   * empty while it loads and 404ing on that would lock everyone out for the
   * first second.
   */
  if (workspaceStatus === "ready" && !hasPermission("sales_operator.conversation.read")) {
    notFound();
  }

  if (listStatus === "ready" && items.length === 0 && filter === "all") {
    const hasChannel = connections.length > 0;
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-chat" /></div>
          <b>No conversations yet</b>
          <p>
            When customers message a connected channel, their conversations appear here. You can watch
            the agent and take over at any time.
          </p>
          {!hasChannel ? <a className="btn primary" href="/sales-operator/channels">Connect a channel</a> : null}
        </div>
      </div>
    );
  }

  return (
    <>
      {notice ? (
        <div className="alert warn" role="status">
          <Icon name="i-info" />
          <div><b>{notice}</b></div>
        </div>
      ) : null}

      <div className="card inbox">
        <div className="list">
          <div className="filters">
            <div className="seg" role="group" aria-label="Filter">
              {FILTERS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => {
                    if (key === filter) return;
                    // Spam and the inbox are different lists. Clearing the
                    // selection lets the new list open its own first thread
                    // instead of leaving the other list's thread beside it.
                    if (key === "spam" || filter === "spam") setCurrentId(null);
                    setFilter(key);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ul>
            {visible.map((item) => (
              <li key={item.id}>
                <button
                  className="row-btn"
                  type="button"
                  aria-current={item.id === currentId}
                  onClick={() => setCurrentId(item.id)}
                >
                  <span className="av">{initials(displayName(item))}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="n">
                      {displayName(item)}
                      {item.needsAttention ? <span className="flag" title="Needs a person" /> : null}
                    </span>
                    <span className="p">{item.latestMessage?.text ?? "No messages yet"}</span>
                  </span>
                  <span className="t">{relativeTime(item.lastMessageAt)}</span>
                </button>
              </li>
            ))}
            {visible.length === 0 ? <li className="empty">No conversations match.</li> : null}
            {nextCursor ? (
              <li>
                <button
                  className="btn sm"
                  type="button"
                  style={{ margin: 8 }}
                  onClick={() => {
                    if (!workspaceId) return;
                    void conversationsApi
                      .listConversations(workspaceId, { ...query, cursor: nextCursor })
                      .then((response) => {
                        setItems((previous) => [...previous, ...response.conversations]);
                        setNextCursor(response.page.nextCursor);
                      });
                  }}
                >
                  Load more
                </button>
              </li>
            ) : null}
          </ul>
        </div>

        <div className="thread">
          <div className="th-h">
            {current ? (
              <>
                <span className="av">{initials(displayName(current))}</span>
                <div>
                  <b>{displayName(current)}</b>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {current.channel.accountName ?? current.channel.provider}
                  </div>
                </div>
                {isSpam
                  ? <span className="pill idle">Marked as spam</span>
                  : current.needsAttention
                  ? <span className="pill crit">Needs a person</span>
                  : heldByMe
                    ? <span className="pill warn">You have this chat</span>
                    : heldBySomeoneElse
                      ? <span className="pill warn">Someone else has this chat</span>
                      : <span className="pill ok">Agent replying</span>}
                <div className="end">
                  {isSpam ? (
                    <button
                      className="btn"
                      type="button"
                      disabled={busy !== null || !canManage}
                      title={canManage ? "Return it to the inbox. Sales Agent answers the last message." : "Only owners and admins can do this"}
                      onClick={() => void run("not-spam", () => conversationsApi.setConversationState(
                        workspaceId!, current.id, "not-spam", conversation?.revision,
                      ))}
                    >
                      Not spam
                    </button>
                  ) : heldByMe ? (
                    <button
                      className="btn"
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void run("hand-back", () => conversationsApi.returnConversationToAgent(
                        workspaceId!, current.id, conversation?.revision,
                      ))}
                    >
                      Hand back to agent
                    </button>
                  ) : (
                    <button
                      className="btn primary"
                      type="button"
                      disabled={busy !== null || !canManage}
                      title={canManage ? undefined : "Only owners and admins can reply"}
                      onClick={() => void run("take-over", () => conversationsApi.takeOverConversation(
                        workspaceId!, current.id, conversation?.revision,
                      ))}
                    >
                      Take over
                    </button>
                  )}
                </div>
              </>
            ) : null}
          </div>

          {/* What the agent understood, before the thread itself. Hidden until
              it has read the conversation — there is no placeholder, because an
              empty summary box would imply the agent had nothing to say. */}
          {conversation?.summary ? (
            <div className="conv-summary">
              <div className="conv-summary__head">
                <Icon name="i-info" size={14} />
                <b>What this is about</b>
                {conversation.analysis?.at ? (
                  <span className="muted">updated {formatDateTime(conversation.analysis.at)}</span>
                ) : null}
              </div>
              <p>{conversation.summary}</p>
            </div>
          ) : null}

          <div className="msgs" ref={messagesRef} aria-live="polite">
            {(detail?.messages ?? []).map((message) => (
              message.kind === "system_event" || message.actor === "system" ? (
                <div className="m sys" key={message.id}>{message.text}</div>
              ) : (
                <div className={`m ${bubbleClass(message)}`} key={message.id}>
                  {message.text}
                  <span className="meta">
                    {authorLabel(message, you)}
                    {message.deliveryStatus === "failed" ? " · not delivered" : ""}
                  </span>
                </div>
              )
            ))}

            {/* An agent draft waiting for review. Only shown when the server
                actually has one pending. */}
            {detail?.pendingSuggestion && detail.pendingSuggestion.suggestionStatus === "pending" ? (
              <div className="m draft">
                <span className="meta" style={{ margin: "0 0 4px" }}>Sales Agent · draft awaiting review</span>
                {detail.pendingSuggestion.text}
                <div className="acts">
                  <button
                    className="btn primary sm"
                    type="button"
                    disabled={busy !== null || !canManage}
                    onClick={() => void run("approve", () => conversationsApi.approveSuggestion(
                      workspaceId!, detail.pendingSuggestion!.id,
                    ))}
                  >
                    Send
                  </button>
                  <button
                    className="btn sm"
                    type="button"
                    disabled={busy !== null || !canManage}
                    onClick={() => {
                      setDraft(detail.pendingSuggestion?.text ?? "");
                      void run("take-over", () => conversationsApi.takeOverConversation(
                        workspaceId!, current!.id, conversation?.revision,
                      ));
                    }}
                  >
                    Edit as me
                  </button>
                  <button
                    className="btn sm"
                    type="button"
                    disabled={busy !== null || !canManage}
                    onClick={() => void run("reject", () => conversationsApi.rejectSuggestion(
                      workspaceId!, detail.pendingSuggestion!.id,
                    ))}
                  >
                    Discard
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {windowClosed ? (
            <p className="reply-window">
              <Icon name="i-clock" size={14} />
              The 24-hour window to reply closed{replyWindow?.closesAt ? ` ${formatDateTime(replyWindow.closesAt)}` : ""}.
              Sales Agent can still answer; your team cannot message until the customer writes again.
            </p>
          ) : null}

          <div className="composer">
            <input
              className="input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                windowClosed
                  ? "The 24-hour reply window has closed"
                  : isSpam
                  ? "Marked as spam. Nothing is sent to this customer."
                : heldByMe
                    ? `Reply to ${current ? displayName(current) : "the customer"} as ${you}`
                    : "Take over to reply as your team"
              }
              disabled={!heldByMe || windowClosed || isSpam || busy !== null}
              aria-label="Reply"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && draft.trim()) {
                  event.preventDefault();
                  void sendDraft();
                }
              }}
            />
            <button
              className="btn primary"
              type="button"
              disabled={!heldByMe || windowClosed || isSpam || busy !== null || !draft.trim()}
              title={windowClosed ? "Meta closes the reply window 24 hours after the customer's last message." : undefined}
              onClick={() => void sendDraft()}
            >
              Send
            </button>
          </div>
        </div>

        <aside className="lead-panel">
          <div>
            <h3>Lead</h3>
            {detail?.lead ? (
              <div className="kv">
                <div>
                  <span>Stage</span>
                  <b>
                    <span className="pill idle">{detail.lead.status.replaceAll("_", " ")}</span>
                    {isReadyToBuy(detail.lead) ? <span className="lead-tag">Ready to buy</span> : null}
                  </b>
                </div>
                {lostReasonLabel(detail.lead) ? (
                  <div><span>Why it was lost</span><b>{lostReasonLabel(detail.lead)}</b></div>
                ) : null}
                <div><span>Score</span><b className="tnum">{detail.lead.score}</b></div>
                {detail.lead.nextAction ? <div><span>Next action</span><b>{detail.lead.nextAction}</b></div> : null}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>Not a lead yet.</p>
            )}
          </div>

          {/* The agent's reading of the customer's last message, shown only for
              the readings it acts on. */}
          {intent ? (
            <div>
              <h3>Last message</h3>
              <p style={{ margin: 0, fontSize: 13.5 }}>{intent}</p>
            </div>
          ) : null}

          {/* "Why the agent stopped" and the agent trail need an escalation
              record and a decision trail the server does not store yet
              (its Phase 2.1 and 2.8). Shown only if the data arrives. */}
          {detail?.escalation ? (
            <div>
              <h3>Why the agent stopped</h3>
              <p style={{ margin: 0, fontSize: 13.5 }}>{detail.escalation.reasonText}</p>
            </div>
          ) : null}
        </aside>
      </div>
    </>
  );

  async function sendDraft() {
    if (!workspaceId || !current || !draft.trim()) return;
    const text = draft.trim();
    // One key per user action, so a double-click or a retry cannot send twice.
    const idempotencyKey = crypto.randomUUID();
    setDraft("");
    await run("send", () => conversationsApi.sendManagerMessage(workspaceId, current.id, { text, idempotencyKey }));
  }
}
