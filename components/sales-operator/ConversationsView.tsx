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
import { isReadyToBuy, leadStatusKey, leadStatusLabel, lostReasonKey } from "@/src/api/sales-operator/leads";
import type { MessageKey } from "@/src/i18n/keys";
import type { Translate } from "@/src/i18n/translate";
import { useI18n } from "@/src/providers/i18n-provider";
import { Bone, Loading } from "@/components/console/Skeleton";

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
 * "Needs a person" comes from the server's own attention state (needsPerson()),
 * never derived in the client from message text. The broader `needsAttention`
 * also fires on an unread message, so it only drives the "Needs you" list.
 *
 * Spam is the agent's call: it marks the conversation and sends nothing. Those
 * conversations are closed, so they have a filter of their own, and "Not spam"
 * returns one to the inbox and has the agent answer it.
 */

type Filter = "all" | "human" | "agent" | "spam";

const FILTERS: [Filter, MessageKey][] = [["all", "conv.filter.all"], ["human", "conv.filter.human"], ["agent", "conv.filter.agent"], ["spam", "conv.filter.spam"]];

function relativeTime(iso: string | null, t: Translate) {
  if (!iso) return "";
  const delta = Date.now() - Date.parse(iso);
  if (!Number.isFinite(delta)) return "";
  const minutes = Math.round(delta / 60_000);
  if (minutes < 1) return t("date.ago.now");
  if (minutes < 60) return t("date.ago.minutes", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("date.ago.hours", { count: hours });
  return t("date.ago.days", { count: Math.round(hours / 24) });
}

function bubbleClass(message: SalesMessage) {
  if (message.kind === "system_event" || message.actor === "system") return "sys";
  if (message.actor === "customer") return "in";
  if (message.actor === "ai_agent") return "agent";
  return "human";
}

export function ConversationsView() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { workspace, status: workspaceStatus, hasPermission } = useWorkspace();
  const { connections } = useSalesOperatorChannels();
  // Taking over, sending or discarding a draft and "not spam" all need
  // conversation.reply on the server — members have it, viewers do not.
  const canReply = hasPermission("sales_operator.conversation.reply");
  const workspaceId = workspace?.id ?? null;
  const you = user?.displayName?.trim() || t("conv.author.you");
  const displayName = (item: ConversationListItem) => item.customer.displayName || item.customer.username || t("conv.customer");

  /** Who sent a message, for the label under the bubble. */
  const authorLabel = (message: SalesMessage) => {
    if (message.actor === "customer") return t("conv.customer");
    // The holding message is a template sent in place of a reply, and a
    // check-in or follow-up is sent on a timer: none of them is something the
    // agent wrote for this customer just now, so each says what it is.
    const automatic = conversationsApi.automaticPurposeKey(message);
    if (automatic) return t(automatic);
    if (message.actor === "ai_agent") return t("conv.author.agent");
    if (message.actor === "system") return t("conv.author.system");
    return message.author?.user?.displayName ?? you;
  };


  const [filter, setFilter] = useState<Filter>("all");
  const [items, setItems] = useState<ConversationListItem[]>([]);
  const [listStatus, setListStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [detailFailed, setDetailFailed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const messagesRef = useRef<HTMLDivElement>(null);

  const query = useMemo(() => (
    // "Needs you" is the server's needsAttention list: taken over, flagged by
    // the agent, a draft waiting or a failed send. "Agent" is filtered
    // client-side over the page we already have.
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
    // The fetch no longer marks anything read, so a message that arrives while
    // the thread is open is marked read here, for this person only.
    const lastMessage = response.messages.at(-1);
    if ((response.conversation.unreadForCaller ?? 0) > 0 && lastMessage) {
      conversationsApi.markConversationRead(workspaceId, currentId, lastMessage.id).catch(() => {});
    }
  }, [currentId, workspaceId]);

  useEffect(() => {
    setDetail(null);
    setDetailFailed(false);
    setDraft("");
    loadDetail().catch(() => { setDetail(null); setDetailFailed(true); });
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
      // These 409s are rules, not a stale revision: reloading would not help.
      const ruleKey = error instanceof YDeckApiError ? conversationsApi.conversationRuleErrorKey(error.code) : null;
      if (ruleKey) {
        setNotice(t(ruleKey));
        await Promise.all([loadList(), loadDetail()]);
      } else if (error instanceof YDeckApiError && error.status === 409) {
        setNotice(t("common.conflict"));
        await Promise.all([loadList(), loadDetail()]);
      } else if (error instanceof YDeckApiError && error.status === 403) {
        // Someone else holds the conversation, or this person may not reply at
        // all. Reload so the header shows who has it rather than leaving a
        // Send button that will keep failing.
        setNotice(t("conv.notice.takenOver"));
        await Promise.all([loadList(), loadDetail()]);
      } else {
        setNotice(error instanceof YDeckApiError ? error.message : t("common.failed"));
      }
    } finally {
      setBusy(null);
    }
  }, [loadDetail, loadList, t]);

  const visible = items.filter((item) => {
    if (filter === "spam") return item.status === "spam";
    // The unfiltered list still returns spam; it belongs under its own filter.
    if (item.status === "spam") return false;
    if (filter === "all" || filter === "human") return true;
    // "Agent": what the agent is handling on its own. An unread message alone
    // does not take a conversation out of this list.
    return item.state ? item.state === "agent_handling" : !item.needsAttention;
  });

  const conversation = detail?.conversation ?? null;
  // The list and the open thread each draw a skeleton until their first answer,
  // so "No conversations match" or an empty thread never shows on the way.
  const listLoading = (listStatus === "idle" || listStatus === "loading") && items.length === 0;
  const detailLoading = Boolean(currentId) && !detailFailed && (!detail || detail.conversation.id !== currentId);
  const current = items.find((item) => item.id === currentId) ?? null;
  const isSpam = (conversation?.status ?? current?.status) === "spam";
  const intent = conversationsApi.intentKey(conversation?.detectedIntent);
  const lostReason = detail?.lead ? lostReasonKey(detail.lead) : null;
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
    // A disconnected channel is not one the customer can write through.
    const hasChannel = connections.some((connection) => connection.status !== "disconnected");
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-chat" /></div>
          <b>{t("conv.empty.title")}</b>
          <p>{t("conv.empty.text")}</p>
          {!hasChannel ? <a className="btn primary" href="/sales-operator/channels">{t("conv.empty.connect")}</a> : null}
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
            <div className="seg" role="group" aria-label={t("conv.filter.label")}>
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
                  {t(label)}
                </button>
              ))}
            </div>
          </div>

          <ul>
            {listLoading ? (
              <li className="sk-wrap" aria-hidden>
                <ul className="sk-rows">
                  {Array.from({ length: 6 }, (_, index) => (
                    <li key={index}>
                      <Bone w={32} h={32} r={999} />
                      <span className="sk-lines"><Bone w={`${70 - (index % 3) * 12}%`} h={12} /><Bone w="85%" h={10} /></span>
                    </li>
                  ))}
                </ul>
              </li>
            ) : null}
            {listStatus === "error" && items.length === 0 ? (
              <li className="empty" role="alert">
                <b>{t("conv.error.list")}</b>
                <button className="btn sm" type="button" onClick={() => { setListStatus("loading"); loadList().catch(() => setListStatus("error")); }}>
                  {t("common.tryAgain")}
                </button>
              </li>
            ) : null}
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
                      {conversationsApi.needsPerson(item) ? <span className="flag" title={t("conv.needsPerson")} /> : null}
                    </span>
                    <span className="p">{item.latestMessage?.text ?? t("conv.noMessages")}</span>
                  </span>
                  <span className="t">{relativeTime(item.lastMessageAt, t)}</span>
                </button>
              </li>
            ))}
            {listStatus === "ready" && visible.length === 0 ? <li className="empty">{t("conv.noMatch")}</li> : null}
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
                  {t("conv.loadMore")}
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
                  ? <span className="pill idle">{t("conv.pill.spam")}</span>
                  : conversationsApi.needsPerson(current)
                  ? <span className="pill crit">{t("conv.pill.needsPerson")}</span>
                  : heldByMe
                    ? <span className="pill warn">{t("conv.pill.mine")}</span>
                    : heldBySomeoneElse
                      ? <span className="pill warn">{t("conv.pill.someoneElse")}</span>
                      : <span className="pill ok">{t("conv.pill.agent")}</span>}
                <div className="end">
                  {isSpam ? (
                    <button
                      className="btn"
                      type="button"
                      disabled={busy !== null || !canReply}
                      title={canReply ? t("conv.notSpam.hint") : t("conv.ownersOnly")}
                      onClick={() => void run("not-spam", () => conversationsApi.setConversationState(
                        workspaceId!, current.id, "not-spam", conversation?.revision,
                      ))}
                    >
                      {t("conv.notSpam")}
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
                      {t("conv.handBack")}
                    </button>
                  ) : (
                    <button
                      className="btn primary"
                      type="button"
                      disabled={busy !== null || !canReply}
                      title={canReply ? undefined : t("conv.takeOver.hint")}
                      onClick={() => void run("take-over", () => conversationsApi.takeOverConversation(
                        workspaceId!, current.id, conversation?.revision,
                      ))}
                    >
                      {t("conv.takeOver")}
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
                <b>{t("conv.summary.title")}</b>
                {conversation.analysis?.at ? (
                  <span className="muted">{t("conv.summary.updated", { time: formatDateTime(conversation.analysis.at, locale) })}</span>
                ) : null}
              </div>
              <p>{conversation.summary}</p>
            </div>
          ) : null}

          <div className="msgs" ref={messagesRef} aria-live="polite" aria-busy={detailLoading || listLoading}>
            {detailLoading || listLoading ? (
              <Loading label={t("conv.loadingThread")}>
                {[["in", 46], ["agent", 58], ["in", 34], ["agent", 50]].map(([side, width], index) => (
                  <Bone key={index} className={`sk-bubble sk-bubble--${side}`} w={`${width}%`} h={38} r={14} />
                ))}
              </Loading>
            ) : null}
            {detailFailed && !detail ? <div className="m sys" role="alert">{t("conv.error.thread")}</div> : null}
            {conversationsApi.threadMessages(detail?.messages ?? []).map((message) => (
              message.kind === "system_event" || message.actor === "system" ? (
                <div className="m sys" key={message.id}>{message.text}</div>
              ) : (
                <div className={`m ${bubbleClass(message)}`} key={message.id}>
                  {message.text}
                  <span className="meta">
                    {authorLabel(message)}
                    {message.deliveryStatus === "failed" ? ` · ${t("conv.notDelivered")}` : ""}
                  </span>
                </div>
              )
            ))}

            {/* An agent draft waiting for review. Only shown when the server
                actually has one pending. */}
            {detail?.pendingSuggestion && detail.pendingSuggestion.suggestionStatus === "pending" ? (
              <div className="m draft">
                <span className="meta" style={{ margin: "0 0 4px" }}>{t("conv.draft.title")}</span>
                {detail.pendingSuggestion.text}
                <div className="acts">
                  <button
                    className="btn primary sm"
                    type="button"
                    disabled={busy !== null || !canReply}
                    onClick={() => void run("approve", () => conversationsApi.approveSuggestion(
                      workspaceId!, detail.pendingSuggestion!.id,
                    ))}
                  >
                    {t("conv.draft.send")}
                  </button>
                  <button
                    className="btn sm"
                    type="button"
                    disabled={busy !== null || !canReply}
                    onClick={() => {
                      setDraft(detail.pendingSuggestion?.text ?? "");
                      void run("take-over", () => conversationsApi.takeOverConversation(
                        workspaceId!, current!.id, conversation?.revision,
                      ));
                    }}
                  >
                    {t("conv.draft.edit")}
                  </button>
                  <button
                    className="btn sm"
                    type="button"
                    disabled={busy !== null || !canReply}
                    onClick={() => void run("reject", () => conversationsApi.rejectSuggestion(
                      workspaceId!, detail.pendingSuggestion!.id,
                    ))}
                  >
                    {t("conv.draft.discard")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {windowClosed ? (
            <p className="reply-window">
              <Icon name="i-clock" size={14} />
              {t("conv.window.closed", { time: replyWindow?.closesAt ? ` ${formatDateTime(replyWindow.closesAt, locale)}` : "" })}
            </p>
          ) : null}

          <div className="composer">
            <input
              className="input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                windowClosed
                  ? t("conv.placeholder.window")
                  : isSpam
                    ? t("conv.placeholder.spam")
                    : heldByMe
                      ? t("conv.placeholder.mine", { name: current ? displayName(current) : t("conv.placeholder.theCustomer"), you })
                      : t("conv.placeholder.takeOver")
              }
              disabled={!heldByMe || windowClosed || isSpam || busy !== null}
              aria-label={t("conv.reply")}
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
              title={windowClosed ? t("conv.window.hint") : undefined}
              onClick={() => void sendDraft()}
            >
              {t("conv.send")}
            </button>
          </div>
        </div>

        <aside className="lead-panel">
          <div>
            <h3>{t("conv.lead.title")}</h3>
            {detailLoading || listLoading ? (
              <Loading className="sk-lines"><Bone w="60%" h={12} /><Bone w="80%" h={12} /><Bone w="40%" h={12} /></Loading>
            ) : detail?.lead ? (
              <div className="kv">
                <div>
                  <span>{t("conv.lead.stage")}</span>
                  <b>
                    <span className="pill idle">{leadStatusKey(detail.lead.status) ? t(leadStatusKey(detail.lead.status)!) : leadStatusLabel(detail.lead.status)}</span>
                    {isReadyToBuy(detail.lead) ? <span className="lead-tag">{t("leads.readyToBuy")}</span> : null}
                  </b>
                </div>
                {lostReason ? <div><span>{t("conv.lead.lostWhy")}</span><b>{t(lostReason)}</b></div> : null}
                <div><span>{t("conv.lead.score")}</span><b className="tnum">{detail.lead.score}</b></div>
                {detail.lead.nextAction ? <div><span>{t("conv.lead.next")}</span><b>{detail.lead.nextAction}</b></div> : null}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>{t("conv.lead.none")}</p>
            )}
          </div>

          {/* The agent's reading of the customer's last message, shown only for
              the readings it acts on. */}
          {intent ? (
            <div>
              <h3>{t("conv.intent.title")}</h3>
              <p style={{ margin: 0, fontSize: 13.5 }}>{t(intent)}</p>
            </div>
          ) : null}

          {/* "Why the agent stopped" and the agent trail need an escalation
              record and a decision trail the server does not store yet
              (its Phase 2.1 and 2.8). Shown only if the data arrives. */}
          {detail?.escalation ? (
            <div>
              <h3>{t("conv.stopped.title")}</h3>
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
