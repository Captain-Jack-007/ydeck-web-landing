"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { ConfirmationDialog } from "@/components/account/ui";
import { BusinessHoursEditor } from "@/components/sales-operator/agent-setup/BusinessHoursEditor";
import { LocalizedTextEditor } from "@/components/sales-operator/agent-setup/LocalizedTextEditor";
import { ReadinessCard } from "@/components/sales-operator/agent-setup/ReadinessCard";
import { TableMappingDialog } from "@/components/sales-operator/agent-setup/TableMappingDialog";
import { TestPanel } from "@/components/sales-operator/agent-setup/TestPanel";
import { YDeckApiError } from "@/src/api/client";
import * as agentSetupApi from "@/src/api/sales-operator/agent-setup";
import type {
  AgentBehaviour,
  AgentBehaviourPatch,
  AgentReadiness,
  ReadinessTarget,
  ReplyLanguage,
} from "@/src/api/sales-operator/agent-setup";
import * as configApi from "@/src/api/sales-operator/configuration";
import type { SalesConfiguration } from "@/src/api/sales-operator/configuration";
import * as knowledgeApi from "@/src/api/sales-operator/knowledge";
import type { KnowledgeSource, KnowledgeTableView } from "@/src/api/sales-operator/knowledge";
import { useConversationUpdates } from "@/src/hooks/useConversationUpdates";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Agent setup, ported from V.setup() in docs/redesign/ydeck-console.html and
 * extended with what the server's agent-setup routes added: readiness, the
 * behaviour settings, and a test reply.
 *
 * The owner and the team teach the agent; they do not chat with customers. So
 * nothing on this page promises that a person will reply, and the one text
 * that may mention a manager is the answer to a customer who asks for one.
 *
 * "What your agent knows" is Company Knowledge: the card lists real knowledge
 * sources and can add, upload, approve and delete them
 * (docs/server-contract/web-knowledge-guide.md). It keeps that name until the
 * Phase 2 facts view replaces the list.
 *
 * Two permissions are in play, because the server checks two. Sources are
 * changed with `sales_operator.configuration.manage`; the behaviour settings
 * and the test need `knowledge.manage`. Owners and admins hold both today, but
 * each control is gated on the one the server will actually check for it.
 *
 * Deviations from the mock, each because the data does not exist:
 *   - the mock's "Answer" column shows answer text; the list route returns no
 *     content, so the column shows what the source is and its review state
 *     instead of fetching every source to fill it;
 *   - the mock's five fixed hand-over rules are replaced by the settings the
 *     server actually has.
 */

const CONFLICT = "Someone else just changed this. Reload to see the latest.";

type Notice = { tone: "ok" | "warn" | "crit"; text: string; lines?: string[] };

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}

const SOURCE_KIND: Record<string, string> = {
  qa: "Questions and answers",
  text: "Pasted text",
  file: "Uploaded file",
  company_text: "Company text",
  website: "Website import",
  instagram: "Instagram import",
};

/** Offered, never saved by itself, while a workspace has no time zone: most are in Uzbekistan. */
const SUGGESTED_TIME_ZONE = "Asia/Tashkent";

/** How long a field stays marked after a checklist action lands on it. */
const HIGHLIGHT_MS = 2_000;

/** Every IANA zone the browser knows, or an empty list on one that cannot say. */
function timeZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
}

export function AgentSetupView() {
  const { workspace, hasPermission } = useWorkspace();
  const { canManage } = useSalesOperatorChannels();
  const workspaceId = workspace?.id ?? null;
  const canEditBehaviour = hasPermission("knowledge.manage");

  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [config, setConfig] = useState<SalesConfiguration | null>(null);
  const [revision, setRevision] = useState<number>(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [behaviour, setBehaviour] = useState<AgentBehaviour | null>(null);
  const [readiness, setReadiness] = useState<AgentReadiness | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<KnowledgeSource | null>(null);
  const [draft, setDraft] = useState({ title: "", question: "", answer: "" });
  const [mapping, setMapping] = useState<{ source: KnowledgeSource; table: KnowledgeTableView } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const zones = useMemo(timeZones, []);

  const loadReadiness = useCallback(async () => {
    if (!workspaceId) return;
    setReadiness(await agentSetupApi.getAgentReadiness(workspaceId));
  }, [workspaceId]);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    // The knowledge list and the configuration are the page; if either fails
    // there is nothing to show. Behaviour and readiness are loaded beside them
    // and may fail on their own without taking the answers list down.
    const [list, configuration, nextBehaviour, nextReadiness] = await Promise.all([
      knowledgeApi.listKnowledgeSources(workspaceId),
      configApi.getSalesConfiguration(workspaceId),
      agentSetupApi.getAgentBehaviour(workspaceId).catch(() => null),
      agentSetupApi.getAgentReadiness(workspaceId).catch(() => null),
    ]);
    setSources(list);
    setConfig(configuration.configuration);
    setRevision(configuration.revision);
    setCompletedSteps(configuration.completedSteps ?? []);
    setBehaviour(nextBehaviour);
    setReadiness(nextReadiness);
    setStatus("ready");
  }, [workspaceId]);

  useEffect(() => { load().catch(() => setStatus("error")); }, [load]);

  // A file is read in the background after upload. While one is being read the
  // list refreshes by itself, so "Processing" turns into "Needs review" without
  // a manual reload. Nothing polls once every source has settled.
  const reading = sources.some((source) => source.state === "processing" || source.extractionStatus === "processing");
  useConversationUpdates(load, { intervalMs: 5_000, enabled: reading && busy === null });

  /**
   * Run a write, turning a conflict into a reload rather than a lost edit.
   * `done` may read the result, for the calls that report what else happened.
   */
  const run = useCallback(async <T,>(key: string, action: () => Promise<T>, done: string | ((result: T) => Notice | string)) => {
    setBusy(key);
    setNotice(null);
    try {
      const result = await action();
      await load();
      const message = typeof done === "function" ? done(result) : done;
      setNotice(typeof message === "string" ? { tone: "ok", text: message } : message);
      return true;
    } catch (error) {
      const personaIssues = agentSetupApi.personaIssueMessages(error);
      if (error instanceof YDeckApiError && error.status === 409) {
        setNotice({ tone: "warn", text: CONFLICT });
        await load();
      } else if (error instanceof YDeckApiError && error.status === 403) {
        setNotice({ tone: "crit", text: "You don't have permission to change the agent's setup." });
      } else if (personaIssues.length > 0) {
        setNotice({ tone: "crit", text: "This text was not saved.", lines: personaIssues });
      } else {
        setNotice({ tone: "crit", text: error instanceof YDeckApiError ? error.message : "That didn't work. Try again." });
      }
      return false;
    } finally {
      setBusy(null);
    }
  }, [load]);

  const approved = sources.filter((source) => knowledgeApi.isUsableByAgent(source));

  const saveConfig = (next: SalesConfiguration) => run(
    "config",
    () => configApi.saveSalesConfiguration(workspaceId!, {
      configuration: next,
      completedSteps,
      // Always sent: without it a save from a stale page silently overwrites
      // whatever somebody else changed in the meantime.
      expectedRevision: revision,
    }),
    "Agent setup saved.",
  );

  const saveBehaviour = (key: string, patch: AgentBehaviourPatch, done = "Agent setup saved.") => {
    if (!behaviour) return Promise.resolve(false);
    return run(key, () => agentSetupApi.updateAgentBehaviour(workspaceId!, patch, behaviour.revision), done);
  };

  const uploadFile = (file: File) => {
    const issue = knowledgeApi.knowledgeFileIssue(file);
    if (issue) {
      setNotice({ tone: "crit", text: issue });
      return;
    }
    void run(
      "upload",
      // The title is sent, not left to the server to read off the file name: it
      // decodes multipart file names as Latin-1, so "Прайс.xlsx" arrived as
      // mojibake. A form field is UTF-8 either way.
      () => knowledgeApi.uploadKnowledgeFile(workspaceId!, { file, title: knowledgeApi.titleFromFileName(file.name) }),
      (source) => (knowledgeApi.isTableSource(source)
        ? `"${source.title}" uploaded. Check its columns, then approve it to let the agent use it.`
        : `"${source.title}" uploaded. Approve it once it has been read to let the agent use it.`),
    );
  };

  const openMapping = async (source: KnowledgeSource) => {
    if (!workspaceId) return;
    setBusy(`columns:${source.id}`);
    setNotice(null);
    try {
      const detail = await knowledgeApi.getKnowledgeSource(workspaceId, source.id);
      if (detail.table) setMapping({ source, table: detail.table });
      else setNotice({ tone: "warn", text: `"${source.title}" is still being read. Its columns appear when that finishes.` });
    } catch (error) {
      setNotice({ tone: "crit", text: error instanceof YDeckApiError ? error.message : "The columns could not be loaded. Try again." });
    } finally {
      setBusy(null);
    }
  };

  const behaviourDisabled = !canEditBehaviour || busy !== null || !behaviour;

  const basicsMissing = useMemo(() => (behaviour && config
    ? agentSetupApi.businessBasicsMissing({
      companyName: config.businessProfile.companyName,
      replyLanguages: behaviour.replyLanguages,
      timezone: behaviour.timezone,
      workingHours: config.businessProfile.workingHours,
      businessHours: behaviour.businessHours,
    })
    : []), [behaviour, config]);

  // Whether the server holds a saved copy of the message. It counts the item
  // done once any holding-message setting has been saved, so until then the
  // text on screen is its built-in wording and is offered as a suggestion.
  const holdingItem = readiness?.items.find((item) => item.key === "holding_message_set") ?? null;

  /**
   * Land a checklist action: bring the card's title to the top of the view,
   * then mark and focus the one field that was meant.
   *
   * Scrolled by hand rather than with scrollIntoView, because the result
   * notice is pinned over the top of the view and would cover the title.
   */
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jumpTo = useCallback((target: Extract<ReadinessTarget, { section: string }>) => {
    const section = document.getElementById(target.section);
    const view = section?.closest<HTMLElement>(".view");
    if (!section || !view) return;
    const field = document.getElementById(target.field) ?? section;
    const pinned = view.querySelector<HTMLElement>(".setup-notice")?.offsetHeight ?? 0;
    const top = section.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - pinned - 12;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    view.scrollTo({ top: Math.max(0, top), behavior: calm ? "auto" : "smooth" });

    document.querySelectorAll(".setup-highlight").forEach((node) => node.classList.remove("setup-highlight"));
    field.classList.add("setup-highlight");
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => field.classList.remove("setup-highlight"), HIGHLIGHT_MS);

    const focusable = field.matches("input, textarea, select, button")
      ? field
      : field.querySelector<HTMLElement>("input:not([disabled]):not([type=hidden]):not([hidden]), textarea:not([disabled]), select:not([disabled]), button:not([disabled])");
    // The scroll above already decided where the view goes.
    focusable?.focus({ preventScroll: true });
  }, []);

  useEffect(() => () => { if (highlightTimer.current) clearTimeout(highlightTimer.current); }, []);
  const toggleLanguage = (language: ReplyLanguage, on: boolean) => {
    if (!behaviour) return;
    const next = on
      ? [...behaviour.replyLanguages, language]
      : behaviour.replyLanguages.filter((entry) => entry !== language);
    void saveBehaviour("languages", { replyLanguages: next });
  };

  return (
    <>
      <div className="page-h">
        <div>
          <h2>Agent setup</h2>
          <p>What Sales Agent knows, how it sounds and what it does when it has no answer yet.</p>
        </div>
      </div>

      {notice ? (
        // Pinned to the top of the view: this page is long, and the result of a
        // switch near the bottom must not land where nobody is looking.
        <div className={`alert setup-notice ${notice.tone === "ok" ? "info" : notice.tone}`} role="status">
          <Icon name={notice.tone === "ok" ? "i-check" : "i-alert"} />
          <div>
            <b>{notice.text}</b>
            {notice.lines?.map((line) => <p key={line}>{line}</p>)}
          </div>
          <button className="icon-btn end" type="button" aria-label="Dismiss" onClick={() => setNotice(null)}>
            <Icon name="i-x" size={14} />
          </button>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="alert crit" role="alert">
          <Icon name="i-alert" />
          <div>
            <b>Agent setup could not be loaded</b>
            <p>Check your connection and try again.</p>
          </div>
          <button className="btn sm end" type="button" onClick={() => { setStatus("loading"); load().catch(() => setStatus("error")); }}>
            Try again
          </button>
        </div>
      ) : null}

      {!canManage && !canEditBehaviour ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>You can view the agent&apos;s setup</b>
            <p>Ask a workspace owner or admin to change its answers or rules.</p>
          </div>
        </div>
      ) : null}

      <ReadinessCard readiness={readiness} basicsMissing={basicsMissing} onJump={jumpTo} />

      <div className="grid-main setup-grid">
        <div className="stack">
          <div className="card" id="knowledge">
            <div className="card-h">
              <h2>What your agent knows</h2>
              <span className="sub">
                {status === "ready"
                  ? `${approved.length} in use of ${sources.length}`
                  : status === "error" ? "Unavailable" : "Loading"}
              </span>
              <div className="end" id="knowledge-actions">
                <input
                  ref={fileInput}
                  type="file"
                  hidden
                  accept={knowledgeApi.KNOWLEDGE_FILE_EXTENSIONS.join(",")}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    // Cleared so choosing the same file again still fires a change.
                    event.target.value = "";
                    if (file) uploadFile(file);
                  }}
                />
                <button
                  className="btn sm"
                  type="button"
                  disabled={!canManage || busy !== null || status !== "ready"}
                  title="PDF, DOCX, TXT, CSV or XLSX, up to 10 MB"
                  onClick={() => fileInput.current?.click()}
                >
                  {busy === "upload" ? "Uploading…" : "Upload a file"}
                </button>
                <button
                  className="btn sm"
                  type="button"
                  disabled={!canManage || busy !== null || status !== "ready"}
                  onClick={() => setAddOpen(true)}
                >
                  <Icon name="i-plus" /> Add answer
                </button>
              </div>
            </div>

            {status === "ready" && sources.length === 0 ? (
              <div className="empty" id="knowledge-list">
                <div className="empty-mark"><Icon name="i-chat" /></div>
                <b>Your agent knows nothing yet</b>
                <p>
                  The agent only answers from this list. Start with delivery, prices and opening hours, or upload
                  a price list as a spreadsheet.
                </p>
              </div>
            ) : (
              <div className="tbl-wrap" id="knowledge-list">
                <table>
                  <thead>
                    <tr><th>Topic</th><th>What it is</th><th>Updated</th><th /></tr>
                  </thead>
                  <tbody>
                    {sources.map((source) => {
                      const state = knowledgeApi.sourceStatus(source);
                      return (
                        <tr key={source.id}>
                          <td><b>{source.title}</b></td>
                          <td className="muted">
                            {knowledgeApi.isTableSource(source)
                              ? "Spreadsheet"
                              : SOURCE_KIND[source.sourceType] ?? source.sourceType}
                            {" · "}
                            <span className={`pill ${state.tone}`}>{state.label}</span>
                          </td>
                          <td className="muted" style={{ whiteSpace: "nowrap" }}>
                            {formatDate(source.updatedAt)}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {knowledgeApi.isTableSource(source) ? (
                              <button
                                className="btn sm"
                                type="button"
                                disabled={busy !== null}
                                onClick={() => void openMapping(source)}
                              >
                                Columns
                              </button>
                            ) : null}
                            {canManage ? (
                              <>
                                {source.approvalStatus === "approved" ? (
                                  <button
                                    className="btn sm"
                                    type="button"
                                    disabled={busy !== null}
                                    onClick={() => void run(
                                      source.id,
                                      () => knowledgeApi.unapproveKnowledgeSource(workspaceId!, source.id),
                                      `"${source.title}" is no longer used by the agent.`,
                                    )}
                                  >
                                    Stop using
                                  </button>
                                ) : (
                                  <button
                                    className="btn primary sm"
                                    type="button"
                                    disabled={busy !== null || source.state === "failed"}
                                    title={source.state === "failed" ? "This source could not be read." : undefined}
                                    onClick={() => void run(
                                      source.id,
                                      () => knowledgeApi.approveKnowledgeSource(workspaceId!, source.id),
                                      (result) => {
                                        // Approving has the agent answer whoever was waiting on
                                        // this; say how that went, in the same breath.
                                        const followUp = knowledgeApi.followUpSummary(result.followUp);
                                        return {
                                          tone: "ok",
                                          text: `"${source.title}" is now used by the agent.`,
                                          ...(followUp ? { lines: [followUp] } : {}),
                                        };
                                      },
                                    )}
                                  >
                                    Approve
                                  </button>
                                )}
                                <button
                                  className="btn sm danger"
                                  type="button"
                                  disabled={busy !== null}
                                  onClick={() => setDeleting(source)}
                                >
                                  Delete
                                </button>
                              </>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <TestPanel workspaceId={workspaceId} canTest={canEditBehaviour} onTested={() => void loadReadiness().catch(() => {})} />

          {behaviour ? (
            <>
              <div className="card">
                <div className="card-h"><h2>Before the agent asks you</h2></div>
                <div className="set-row">
                  <label htmlFor="clarify">
                    Ask one clarifying question first
                    <small>For a question that names no product, such as &ldquo;How much is it?&rdquo;</small>
                  </label>
                  <span className="sw">
                    <input
                      type="checkbox"
                      role="switch"
                      id="clarify"
                      checked={behaviour.beforeFlagging.askClarifyingQuestion}
                      disabled={behaviourDisabled}
                      onChange={(event) => void saveBehaviour("clarify", { beforeFlagging: { askClarifyingQuestion: event.target.checked } })}
                    />
                    <span />
                  </span>
                </div>
                <div className="set-row">
                  <label htmlFor="contact">
                    Ask for a name and phone number
                    <small>Only when the customer has not given them. Asked once in a conversation.</small>
                  </label>
                  <span className="sw">
                    <input
                      type="checkbox"
                      role="switch"
                      id="contact"
                      checked={behaviour.beforeFlagging.askForContact}
                      disabled={behaviourDisabled}
                      onChange={(event) => void saveBehaviour("contact", { beforeFlagging: { askForContact: event.target.checked } })}
                    />
                    <span />
                  </span>
                </div>
              </div>

              {/* The switch and the text it sends are one setting, so they sit
                  in one card: the switch in the header, the text under it. */}
              <div className="card" id="holding">
                <div className="card-h">
                  <h2>Message while the agent checks</h2>
                  <div className="end setup-switch">
                    <label htmlFor="holding-switch">Let the customer know we&apos;ll get back to them</label>
                    <span className="sw">
                      <input
                        type="checkbox"
                        role="switch"
                        id="holding-switch"
                        checked={behaviour.holdingMessage.enabled}
                        disabled={behaviourDisabled}
                        onChange={(event) => void saveBehaviour("holding", { holdingMessage: { enabled: event.target.checked } })}
                      />
                      <span />
                    </span>
                  </div>
                </div>
                <div className="card-b form">
                  <p className="muted setup-lead">
                    {behaviour.holdingMessage.enabled
                      ? "On. Sent instead of a reply while a question waits for you, at most once a day per conversation."
                      : "Off. Nothing is sent while a question waits for you. Switch it on to send the text below, at most once a day per conversation."}
                  </p>
                  <LocalizedTextEditor
                    id="holding-text"
                    label="Message while the agent checks"
                    hint="Says the agent is checking and will answer. It must not say a person will reply."
                    value={behaviour.holdingMessage.texts}
                    automatic={behaviour.holdingMessage.automatic}
                    maxLength={1000}
                    disabled={behaviourDisabled}
                    saving={busy === "holding-text"}
                    suggested={holdingItem ? !holdingItem.done : false}
                    saved={holdingItem?.done ?? false}
                    onSave={(texts) => void saveBehaviour(
                      "holding-text",
                      { holdingMessage: { texts } },
                      Object.keys(texts).length === agentSetupApi.LANGUAGES.length ? "Saved in all 4 languages." : "Message saved.",
                    )}
                  />
                  <LocalizedTextEditor
                    id="person-text"
                    label="When the customer asks for a person"
                    hint="Sent instead of the text above. The only message that may mention a manager."
                    value={behaviour.holdingMessage.personTexts}
                    automatic={behaviour.holdingMessage.personAutomatic}
                    maxLength={1000}
                    disabled={behaviourDisabled}
                    saving={busy === "person-text"}
                    onSave={(personTexts) => void saveBehaviour("person-text", { holdingMessage: { personTexts } })}
                  />
                </div>
              </div>

              <div className="card">
                <div className="card-h"><h2>Bring in your team when…</h2></div>
                <div className="set-row">
                  <label htmlFor="complaint">
                    A customer complains
                    <small>Your team is notified straight away</small>
                  </label>
                  <span className="sw">
                    <input
                      type="checkbox"
                      role="switch"
                      id="complaint"
                      checked={behaviour.handoff.complaintEscalation}
                      disabled={behaviourDisabled}
                      onChange={(event) => void saveBehaviour("complaint", { handoff: { complaintEscalation: event.target.checked } })}
                    />
                    <span />
                  </span>
                </div>
                <div className="set-row">
                  <label htmlFor="max-questions">
                    The agent has asked this many questions
                    <small>Between 1 and 20. Saved when you click away.</small>
                  </label>
                  <input
                    className="input setup-num"
                    id="max-questions"
                    type="number"
                    min={1}
                    max={20}
                    key={behaviour.handoff.maximumQuestionsBeforeHandoff}
                    defaultValue={behaviour.handoff.maximumQuestionsBeforeHandoff}
                    disabled={behaviourDisabled}
                    onBlur={(event) => {
                      const value = Number(event.target.value);
                      if (!Number.isInteger(value) || value < 1 || value > 20) {
                        event.target.value = String(behaviour.handoff.maximumQuestionsBeforeHandoff);
                        return;
                      }
                      if (value === behaviour.handoff.maximumQuestionsBeforeHandoff) return;
                      void saveBehaviour("max-questions", { handoff: { maximumQuestionsBeforeHandoff: value } });
                    }}
                  />
                </div>
              </div>

              <div className="card">
                <div className="card-h"><h2>Customers who say they will buy</h2></div>
                <div className="set-row">
                  <label htmlFor="check-in">
                    Check in once if they go quiet
                    <small>About 20 hours after their last message, and never a second time.</small>
                  </label>
                  <span className="sw">
                    <input
                      type="checkbox"
                      role="switch"
                      id="check-in"
                      checked={behaviour.willBuyCheckIn.enabled}
                      disabled={behaviourDisabled}
                      onChange={(event) => void saveBehaviour("check-in", { willBuyCheckIn: { enabled: event.target.checked } })}
                    />
                    <span />
                  </span>
                </div>
                <div className="card-b form">
                  <LocalizedTextEditor
                    id="check-in-text"
                    label="The check-in message"
                    hint="It must not say a person will reply."
                    value={behaviour.willBuyCheckIn.texts}
                    automatic={behaviour.willBuyCheckIn.automatic}
                    maxLength={1000}
                    disabled={behaviourDisabled}
                    saving={busy === "check-in-text"}
                    onSave={(texts) => void saveBehaviour("check-in-text", { willBuyCheckIn: { texts } })}
                  />
                </div>
              </div>

              <div className="card">
                <div className="card-h"><h2>Standard messages</h2></div>
                <div className="card-b form">
                  <LocalizedTextEditor
                    id="greeting"
                    label="Greeting"
                    hint="The first message in a new conversation."
                    value={behaviour.templates.greeting}
                    automatic={behaviour.templates.greeting.automatic}
                    maxLength={2000}
                    disabled={behaviourDisabled}
                    saving={busy === "greeting"}
                    onSave={(texts) => void saveBehaviour("greeting", { templates: { greeting: texts } })}
                  />
                  <LocalizedTextEditor
                    id="disclosure"
                    label="Who the customer is talking to"
                    hint="The agent's answer to &ldquo;Are you a real person?&rdquo;. It must say it is a virtual assistant."
                    value={behaviour.templates.disclosure}
                    automatic={behaviour.templates.disclosure.automatic}
                    maxLength={2000}
                    disabled={behaviourDisabled}
                    saving={busy === "disclosure"}
                    onSave={(texts) => void saveBehaviour("disclosure", { templates: { disclosure: texts } })}
                  />
                  <LocalizedTextEditor
                    id="out-of-hours"
                    label="Outside business hours"
                    value={behaviour.templates.outOfHours}
                    automatic={behaviour.templates.outOfHours.automatic}
                    maxLength={2000}
                    disabled={behaviourDisabled}
                    saving={busy === "out-of-hours"}
                    onSave={(texts) => void saveBehaviour("out-of-hours", { templates: { outOfHours: texts } })}
                  />
                </div>
              </div>
            </>
          ) : status === "ready" ? (
            <div className="alert warn">
              <Icon name="i-alert" />
              <div>
                <b>The agent&apos;s behaviour settings could not be loaded</b>
                <p>The approved answers above still work. Reload the page to try again.</p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="stack">
          <div className="card" id="business">
            <div className="card-h"><h2>Business basics</h2></div>
            <div className="card-b form">
              <div className="field" id="field-company">
                <label htmlFor="company">Company name</label>
                <input
                  className="input"
                  id="company"
                  key={config?.businessProfile.companyName ?? ""}
                  defaultValue={config?.businessProfile.companyName ?? ""}
                  maxLength={160}
                  disabled={!canManage || busy !== null || !config}
                  onBlur={(event) => {
                    const value = event.target.value.trim();
                    if (!config || value === (config.businessProfile.companyName ?? "")) return;
                    void saveConfig({ ...config, businessProfile: { ...config.businessProfile, companyName: value } });
                  }}
                />
                <small>How the agent names your business. Saved when you click away.</small>
              </div>

              {behaviour ? (
                <>
                  <div className="field" id="field-languages">
                    <span className="lbl">Reply languages</span>
                    <div className="chips setup-chips" role="group" aria-label="Reply languages">
                      {agentSetupApi.REPLY_LANGUAGES.map(({ key, label }) => {
                        const on = behaviour.replyLanguages.includes(key);
                        return (
                          <button
                            key={key}
                            className="chip"
                            type="button"
                            aria-pressed={on}
                            // The agent must be able to answer in something.
                            disabled={behaviourDisabled || (on && behaviour.replyLanguages.length === 1)}
                            onClick={() => toggleLanguage(key, !on)}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <small>The agent answers in the customer&apos;s language when it is one of these.</small>
                  </div>

                  <div className="field" id="field-timezone">
                    <label htmlFor="timezone">
                      Time zone
                      {behaviour.timezone ? null : <span className="loc-text__state loc-text__state--suggested">Suggested</span>}
                    </label>
                    {zones.length > 0 ? (
                      <select
                        className="input"
                        id="timezone"
                        // Nothing is stored yet: the picker starts on the
                        // suggestion, and choosing any zone saves that zone.
                        value={behaviour.timezone ?? SUGGESTED_TIME_ZONE}
                        disabled={behaviourDisabled}
                        onChange={(event) => {
                          if (event.target.value) void saveBehaviour("timezone", { timezone: event.target.value }, "Time zone saved.");
                        }}
                      >
                        {[behaviour.timezone, SUGGESTED_TIME_ZONE]
                          .filter((zone): zone is string => Boolean(zone) && !zones.includes(zone as string))
                          .map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
                        {zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
                      </select>
                    ) : (
                      <input
                        className="input"
                        id="timezone"
                        key={behaviour.timezone ?? ""}
                        defaultValue={behaviour.timezone ?? SUGGESTED_TIME_ZONE}
                        disabled={behaviourDisabled}
                        onBlur={(event) => {
                          const value = event.target.value.trim();
                          if (value && value !== behaviour.timezone && value !== SUGGESTED_TIME_ZONE) {
                            void saveBehaviour("timezone", { timezone: value }, "Time zone saved.");
                          }
                        }}
                      />
                    )}
                    {behaviour.timezone ? (
                      <small>Business hours are read in this time zone.</small>
                    ) : (
                      <div className="loc-text__acts">
                        <button
                          className="btn primary sm"
                          type="button"
                          disabled={behaviourDisabled}
                          onClick={() => void saveBehaviour("timezone", { timezone: SUGGESTED_TIME_ZONE }, "Time zone saved.")}
                        >
                          Use {SUGGESTED_TIME_ZONE.replaceAll("_", " ")}
                        </button>
                        <small>Not set yet. Confirm the suggestion or pick another; business hours are read in this time zone.</small>
                      </div>
                    )}
                  </div>

                  <BusinessHoursEditor
                    value={behaviour.businessHours}
                    note={behaviour.hoursNote}
                    changedElsewhere={behaviour.hoursChangedElsewhere}
                    disabled={behaviourDisabled}
                    saving={busy === "hours"}
                    onSave={(businessHours) => void saveBehaviour("hours", { businessHours }, "Business hours saved.")}
                  />
                </>
              ) : null}
            </div>
          </div>

          {behaviour ? (
            <div className="card" id="voice">
              <div className="card-h"><h2>Voice</h2></div>
              <div className="card-b form">
                <div className="field" id="field-tone">
                  <span className="lbl">Tone</span>
                  <div className="chips setup-chips" role="group" aria-label="Tone">
                    {agentSetupApi.TONE_PRESETS.map(({ key, label, hint }) => (
                      <button
                        key={key}
                        className="chip"
                        type="button"
                        title={hint}
                        aria-pressed={behaviour.tonePreset === key}
                        disabled={behaviourDisabled}
                        onClick={() => {
                          if (behaviour.tonePreset !== key) void saveBehaviour("tone", { tonePreset: key });
                        }}
                      >
                        {label}
                      </button>
                    ))}
                    <button
                      className="chip"
                      type="button"
                      title="Only your own instructions, with no preset"
                      aria-pressed={behaviour.tonePreset === "custom"}
                      disabled={behaviourDisabled}
                      onClick={() => {
                        if (behaviour.tonePreset !== "custom") void saveBehaviour("tone", { tonePreset: "custom" });
                      }}
                    >
                      My own
                    </button>
                  </div>
                  <small>
                    {behaviour.tonePreset === null
                      ? "The agent uses its built-in tone until you choose one."
                      : behaviour.tonePreset === "custom"
                        ? "The agent follows only the instructions below."
                        : agentSetupApi.TONE_PRESETS.find((preset) => preset.key === behaviour.tonePreset)?.hint}
                  </small>
                </div>

                <CustomInstructions
                  key={behaviour.customInstructions}
                  value={behaviour.customInstructions}
                  maxLength={behaviour.customInstructionsMaxLength}
                  disabled={behaviourDisabled}
                  onSave={(customInstructions) => void saveBehaviour("instructions", { customInstructions })}
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Add a question-and-answer source. Website and Instagram imports exist
          on the server and are not surfaced yet. */}
      <ConfirmationDialog
        open={addOpen}
        title="Add an approved answer"
        description="The agent may use this once an owner or admin approves it. It starts unapproved."
        confirmLabel="Add answer"
        confirmVariant="primary"
        loading={busy === "add"}
        disabled={!draft.title.trim() || !draft.question.trim() || !draft.answer.trim()}
        onCancel={() => setAddOpen(false)}
        onConfirm={() => {
          setAddOpen(false);
          void run(
            "add",
            () => knowledgeApi.addQaSource(workspaceId!, {
              title: draft.title.trim(),
              entries: [{ question: draft.question.trim(), answer: draft.answer.trim() }],
            }),
            `"${draft.title.trim()}" added. Approve it to let the agent use it.`,
          ).then(() => setDraft({ title: "", question: "", answer: "" }));
        }}
      >
        <div className="form">
          <div className="field">
            <label htmlFor="k-title">Topic</label>
            <input className="input" id="k-title" value={draft.title}
              onChange={(event) => setDraft((d) => ({ ...d, title: event.target.value }))} />
          </div>
          <div className="field">
            <label htmlFor="k-question">Question a customer might ask</label>
            <input className="input" id="k-question" value={draft.question}
              onChange={(event) => setDraft((d) => ({ ...d, question: event.target.value }))} />
          </div>
          <div className="field">
            <label htmlFor="k-answer">Answer</label>
            <textarea className="input" id="k-answer" rows={4} value={draft.answer}
              onChange={(event) => setDraft((d) => ({ ...d, answer: event.target.value }))} />
          </div>
        </div>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={deleting !== null}
        title="Delete this answer?"
        description={`The agent will stop using "${deleting?.title ?? ""}". Conversations that already used it are not changed.`}
        confirmLabel="Delete"
        loading={busy === deleting?.id}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const source = deleting;
          setDeleting(null);
          if (source) {
            void run(source.id, () => knowledgeApi.deleteKnowledgeSource(workspaceId!, source.id), `"${source.title}" deleted.`);
          }
        }}
      />

      <TableMappingDialog
        title={mapping?.source.title ?? ""}
        table={mapping?.table ?? null}
        busy={busy === "mapping"}
        canEdit={canManage}
        onCancel={() => setMapping(null)}
        onSave={(next) => {
          const target = mapping;
          if (!target) return;
          void run(
            "mapping",
            () => knowledgeApi.updateKnowledgeTableMapping(workspaceId!, target.source.id, next),
            `The columns of "${target.source.title}" were saved and its facts rebuilt.`,
          ).then((saved) => { if (saved) setMapping(null); });
        }}
      />
    </>
  );
}

/**
 * The owner's own instructions for how the agent should sound.
 *
 * Kept as its own component so the box holds its text while being typed in and
 * takes the server's copy again (through `key`) whenever that changes.
 */
function CustomInstructions({
  value,
  maxLength,
  disabled,
  onSave,
}: {
  value: string;
  maxLength: number;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  return (
    <div className="field">
      <label htmlFor="instructions">Your own instructions</label>
      <textarea
        className="input"
        id="instructions"
        rows={3}
        maxLength={maxLength}
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => { if (text.trim() !== value.trim()) onSave(text.trim()); }}
      />
      <small>
        Added to the tone above, for example &ldquo;Address customers formally&rdquo;. Saved when you click away.
        {" "}<span className="tnum">{text.length}/{maxLength}</span>
      </small>
    </div>
  );
}
