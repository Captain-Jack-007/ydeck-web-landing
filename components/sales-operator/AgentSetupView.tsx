"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { ConfirmationDialog } from "@/components/account/ui";
import { BusinessHoursEditor } from "@/components/sales-operator/agent-setup/BusinessHoursEditor";
import { CustomerQuestions } from "@/components/sales-operator/agent-setup/CustomerQuestions";
import { KnowledgeFacts } from "@/components/sales-operator/agent-setup/KnowledgeFacts";
import { KnowledgeSearchBox } from "@/components/sales-operator/agent-setup/KnowledgeSearchBox";
import { LocalizedTextEditor } from "@/components/sales-operator/agent-setup/LocalizedTextEditor";
import { ReadinessCard } from "@/components/sales-operator/agent-setup/ReadinessCard";
import { TableMappingDialog } from "@/components/sales-operator/agent-setup/TableMappingDialog";
import { TestChatDrawer, type FixTarget } from "@/components/sales-operator/agent-setup/TestChatDrawer";
import { YDeckApiError } from "@/src/api/client";
import * as agentSetupApi from "@/src/api/sales-operator/agent-setup";
import type {
  AgentBehaviour,
  AgentBehaviourPatch,
  AgentReadiness,
  JumpTarget,
  ReplyLanguage,
} from "@/src/api/sales-operator/agent-setup";
import * as configApi from "@/src/api/sales-operator/configuration";
import type { SalesConfiguration } from "@/src/api/sales-operator/configuration";
import * as knowledgeApi from "@/src/api/sales-operator/knowledge";
import type { CustomerQuestion, KnowledgeFact, KnowledgeSource, KnowledgeTableView, WaitingCustomersFollowUp } from "@/src/api/sales-operator/knowledge";
import { useConversationUpdates } from "@/src/hooks/useConversationUpdates";
import type { MessageKey } from "@/src/i18n/keys";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { Bone, CardSkeleton, Loading, TableSkeleton } from "@/components/console/Skeleton";

/**
 * Agent setup.
 *
 * Setup is light. The agent handles the conversation itself and learns the
 * shop's facts on its own; the owner only confirms what involves money, and
 * tries it. So the page opens with four steps, in the order they happen, then
 * what the agent knows with the money facts first. Everything else, tone, hours
 * and messages, has a working default and comes after.
 *
 * The owner and the team teach the agent; they do not chat with customers. So
 * nothing on this page promises that a person will reply, and the one text
 * that may mention a manager is the answer to a customer who asks for one.
 *
 * Two permissions are in play, because the server checks two. Sources and facts
 * are changed with `sales_operator.configuration.manage`; the behaviour
 * settings, learning and the test chat need `knowledge.manage`. Owners and
 * admins hold both today, but each control is gated on the one the server will
 * actually check for it.
 *
 * Every word on the page is a dictionary key (src/i18n). The texts the agent
 * sends to customers are not: those are the owner's own, in four languages.
 */

type Notice = { tone: "ok" | "warn" | "crit"; text: string; lines?: string[] };

type BulkKind = "confirm" | "approve" | "reject";

/** The words of each window that lists facts to act on together. */
const BULK_WORDS = {
  confirm: { title: "knowledge.confirm.all.title", description: "knowledge.confirm.all.description", action: "knowledge.confirm.all.action", done: "knowledge.confirm.all.done" },
  approve: { title: "knowledge.other.all.approve.title", description: "knowledge.other.all.approve.description", action: "knowledge.other.all.approve.action", done: "knowledge.other.all.approve.done" },
  reject: { title: "knowledge.other.all.reject.title", description: "knowledge.other.all.reject.description", action: "knowledge.other.all.reject.action", done: "knowledge.other.all.reject.done" },
} as const;

/** Offered, never saved by itself, while a workspace has no time zone: most are in Uzbekistan. */
const SUGGESTED_TIME_ZONE = "Asia/Tashkent";

/** How long a field stays marked after an action lands on it. */
const HIGHLIGHT_MS = 2_000;

/** Every IANA zone the browser knows, or an empty list on one that cannot say. */
function timeZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
}

/**
 * The setup is shown in two tabs of Sales Agent's workflow: what the agent
 * knows (with the steps to get it ready), and how it behaves. Both are this one
 * view, so a step or a "Fix this" can land on a card in either tab.
 */
export type SetupPart = "knowledge" | "settings";

/** Where each tab lives. */
export const SETUP_PART_HREF: Record<SetupPart, string> = {
  knowledge: "/sales-operator/knowledge",
  settings: "/sales-operator/agent",
};

/** The tab that holds each card a jump can land on. */
const CARD_PART: Record<string, SetupPart> = {
  knowledge: "knowledge",
  learning: "knowledge",
  holding: "settings",
  business: "settings",
  voice: "settings",
};

/** A jump carried to the other tab in the address, as `#jump=card/field`. */
const JUMP_PREFIX = "#jump=";

export function AgentSetupView({ part = "knowledge" }: { part?: SetupPart } = {}) {
  const { t, tn, locale } = useI18n();
  const router = useRouter();
  const { workspace, hasPermission } = useWorkspace();
  const { canManage } = useSalesOperatorChannels();
  const workspaceId = workspace?.id ?? null;
  const canEditBehaviour = hasPermission("knowledge.manage");

  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [facts, setFacts] = useState<KnowledgeFact[]>([]);
  const [questions, setQuestions] = useState<CustomerQuestion[]>([]);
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
  const [editingFact, setEditingFact] = useState<{ fact: KnowledgeFact; fromChat: boolean } | null>(null);
  const [factText, setFactText] = useState("");
  /** The facts "Confirm all" lists: kept as they were when the window opened, so exactly these are confirmed. */
  /** The window for Confirm all, Approve all or Reject all: the facts it lists, taken when it opened. */
  const [bulk, setBulk] = useState<{ kind: BulkKind; facts: KnowledgeFact[] } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatFocus, setChatFocus] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const zones = useMemo(timeZones, []);

  const loadReadiness = useCallback(async () => {
    if (!workspaceId) return;
    setReadiness(await agentSetupApi.getAgentReadiness(workspaceId));
  }, [workspaceId]);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    // The knowledge list and the configuration are the page; if either fails
    // there is nothing to show. The rest is loaded beside them and may fail on
    // its own without taking the page down.
    const [list, configuration, nextBehaviour, nextReadiness, nextFacts, nextQuestions] = await Promise.all([
      knowledgeApi.listKnowledgeSources(workspaceId),
      configApi.getSalesConfiguration(workspaceId),
      agentSetupApi.getAgentBehaviour(workspaceId).catch(() => null),
      agentSetupApi.getAgentReadiness(workspaceId).catch(() => null),
      knowledgeApi.listKnowledgeFacts(workspaceId).catch(() => [] as KnowledgeFact[]),
      knowledgeApi.listCustomerQuestions(workspaceId).catch(() => [] as CustomerQuestion[]),
    ]);
    setSources(list);
    setFacts(nextFacts);
    setQuestions(nextQuestions);
    setConfig(configuration.configuration);
    setRevision(configuration.revision);
    setCompletedSteps(configuration.completedSteps ?? []);
    setBehaviour(nextBehaviour);
    setReadiness(nextReadiness);
    setStatus("ready");
  }, [workspaceId]);

  useEffect(() => { load().catch(() => setStatus("error")); }, [load]);

  // The agent reads in the background: a file after upload, and its own
  // learning after a channel connects. While it does, the page refreshes by
  // itself, so the learning bar moves and "Processing" turns into facts without
  // a reload. Nothing polls once it has settled.
  const learningState = readiness?.items.find((item) => item.key === "learning_done")?.detail?.state;
  // A source learned in the background (a long file, one part at a time) shows
  // "Reading part 2 of 5" and its facts as they are found, so it refreshes more
  // often. The server has no live events for the web yet, so this polls; it
  // stops by itself once every source has settled.
  const learningInBackground = sources.some((source) => knowledgeApi.learningInBackground(source));
  const reading = learningInBackground
    || sources.some((source) => source.state === "processing" || source.extractionStatus === "processing" || source.companyExtraction?.status === "processing")
    || learningState === "learning" || learningState === "learning_more";
  useConversationUpdates(load, { intervalMs: learningInBackground ? 3_000 : 5_000, enabled: reading && busy === null });

  const followUpText = useCallback((followUp: WaitingCustomersFollowUp | null | undefined) => (
    knowledgeApi.followUpLines(followUp).map((line) => ("plural" in line ? tn(line.plural, line.count) : t(line.key, { count: line.count })))
  ), [t, tn]);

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
      const issues = agentSetupApi.personaIssues(error);
      if (error instanceof YDeckApiError && error.status === 409) {
        setNotice({ tone: "warn", text: t("common.conflict") });
        await load();
      } else if (error instanceof YDeckApiError && error.status === 403) {
        setNotice({ tone: "crit", text: t("setup.noPermission") });
      } else if (issues.length > 0) {
        setNotice({
          tone: "crit",
          text: t("text.notSaved"),
          lines: issues.map((issue) => {
            const field = t(issue.field);
            const subject = issue.language ? t("persona.inLanguage", { field, language: t(issue.language) }) : field;
            return t(issue.reason === "human" ? "persona.human" : issue.reason === "handover" ? "persona.handover" : "persona.other", { subject });
          }),
        });
      } else {
        // The server's own sentence when it has one: it knows what went wrong.
        setNotice({ tone: "crit", text: error instanceof YDeckApiError ? error.message : t("common.failed") });
      }
      return false;
    } finally {
      setBusy(null);
    }
  }, [load, t]);

  const approved = sources.filter((source) => knowledgeApi.isUsableByAgent(source));
  const groups = useMemo(() => knowledgeApi.groupFacts(facts), [facts]);
  const sourceName = useCallback((fact: KnowledgeFact) => (
    sources.find((source) => source.id === fact.sourceId)?.title ?? t("common.businessProfile")
  ), [sources, t]);

  const saveConfig = (next: SalesConfiguration) => run(
    "config",
    () => configApi.saveSalesConfiguration(workspaceId!, {
      configuration: next,
      completedSteps,
      // Always sent: without it a save from a stale page silently overwrites
      // whatever somebody else changed in the meantime.
      expectedRevision: revision,
    }),
    t("setup.saved"),
  );

  const saveBehaviour = (key: string, patch: AgentBehaviourPatch, done: MessageKey = "setup.saved") => {
    if (!behaviour) return Promise.resolve(false);
    return run(key, () => agentSetupApi.updateAgentBehaviour(workspaceId!, patch, behaviour.revision), t(done));
  };

  const uploadFile = (file: File) => {
    const issue = knowledgeApi.knowledgeFileIssue(file);
    if (issue) {
      setNotice({ tone: "crit", text: t(issue) });
      return;
    }
    void run(
      "upload",
      // The title is sent, not left to the server to read off the file name: a
      // form field is UTF-8 whatever the multipart parser makes of the name.
      () => knowledgeApi.uploadKnowledgeFile(workspaceId!, { file, title: knowledgeApi.titleFromFileName(file.name) }),
      (source) => (source.duplicate
        ? { tone: "warn", text: t("knowledge.source.duplicate", { title: source.title }) }
        : t(knowledgeApi.isTableSource(source) ? "knowledge.source.uploadedTable" : "knowledge.source.uploaded", { title: source.title })),
    );
  };

  const openMapping = async (source: KnowledgeSource) => {
    if (!workspaceId) return;
    setBusy(`columns:${source.id}`);
    setNotice(null);
    try {
      const detail = await knowledgeApi.getKnowledgeSource(workspaceId, source.id);
      if (detail.table) setMapping({ source, table: detail.table });
      else setNotice({ tone: "warn", text: t("knowledge.source.stillReading", { title: source.title }) });
    } catch (error) {
      setNotice({ tone: "crit", text: error instanceof YDeckApiError ? error.message : t("knowledge.source.columnsError") });
    } finally {
      setBusy(null);
    }
  };

  /** A fact write, with what it did for the customers who were waiting. */
  const factAction = (fact: KnowledgeFact, action: () => Promise<{ followUp?: WaitingCustomersFollowUp }>, done: MessageKey) => run(
    `fact:${fact.id}`,
    action,
    (result) => {
      const lines = followUpText(result.followUp);
      return { tone: "ok", text: t(done), ...(lines.length ? { lines } : {}) };
    },
  );

  /** Confirm all (money) and Approve all (waiting for review) approve every listed fact; Reject all sets them aside. */
  const runBulk = (kind: BulkKind, facts: KnowledgeFact[]) => {
    const ids = facts.map((fact) => fact.id);
    const words = BULK_WORDS[kind];
    const notice = (changed: number, skippedCount: number, followUp?: WaitingCustomersFollowUp): Notice => {
      const skipped = skippedCount ? tn("knowledge.confirm.all.skipped", skippedCount) : null;
      // Nothing changed means every fact had changed meanwhile: say that, not "Confirmed 0 facts".
      if (!changed) return { tone: "warn", text: skipped ?? t("common.conflict") };
      const lines = [...(skipped ? [skipped] : []), ...followUpText(followUp)];
      const done: Notice = { tone: "ok", text: tn(words.done, changed) };
      return lines.length ? { ...done, lines } : done;
    };
    return kind === "reject"
      ? run(`bulk-${kind}`, () => knowledgeApi.rejectKnowledgeFacts(workspaceId!, ids), (result) => notice(result.rejected.length, result.skipped.length))
      : run(`bulk-${kind}`, () => knowledgeApi.confirmKnowledgeFacts(workspaceId!, ids), (result) => notice(result.approved.length, result.skipped.length, result.followUp));
  };

  /** The owner's answer to a customer's question: what the agent learned, and what still waits for them. */
  const answerQuestion = (question: CustomerQuestion, text: string) => run(
    `question:${question.id}`,
    () => knowledgeApi.answerCustomerQuestion(workspaceId!, question.id, text, `answer:${question.id}:${Date.now()}`),
    (result) => {
      const outcome = knowledgeApi.answerOutcome(result);
      const lines = [
        ...followUpText(result.followUp),
        ...(outcome.waiting ? [tn("questions.result.waiting", outcome.waiting)] : []),
        ...(outcome.followUp ? [t("questions.result.followUp")] : []),
      ];
      const learnedNothing = outcome.using + outcome.waiting === 0;
      const notice: Notice = { tone: learnedNothing ? "warn" : "ok", text: t(learnedNothing ? "questions.result.nothing" : "questions.result.learned") };
      return lines.length ? { ...notice, lines } : notice;
    },
  );

  const startLearning = async () => {
    if (!workspaceId) return;
    setBusy("learn");
    setNotice(null);
    try {
      const result = await agentSetupApi.startLearning(workspaceId);
      await loadReadiness().catch(() => {});
      setNotice({ tone: "ok", text: t(result.started ? "readiness.learning.started" : "readiness.learning.alreadyRunning") });
    } catch (error) {
      setNotice({ tone: "crit", text: error instanceof YDeckApiError ? error.message : t("common.failed") });
    } finally {
      setBusy(null);
    }
  };

  const behaviourDisabled = !canEditBehaviour || busy !== null || !behaviour;
  // What the company knowledge says about the basics: offered, never saved by itself.
  const suggestions = behaviour ? agentSetupApi.settingSuggestions(behaviour, SUGGESTED_TIME_ZONE) : null;
  const suggestedZone = suggestions?.timezone?.value ?? SUGGESTED_TIME_ZONE;
  const useAllPatch = suggestions && behaviour?.fromSources ? agentSetupApi.useAllSuggestionsPatch(suggestions) : {};
  const useAllCount = Object.keys(useAllPatch).length;
  const languageNames = (languages: ReplyLanguage[]) => languages
    .map((language) => t(agentSetupApi.REPLY_LANGUAGES.find((entry) => entry.key === language)!.label))
    .join(", ");
  const toggleLanguage = (language: ReplyLanguage, on: boolean) => {
    if (!behaviour) return;
    const next = on
      ? [...behaviour.replyLanguages, language]
      : behaviour.replyLanguages.filter((entry) => entry !== language);
    void saveBehaviour("languages", { replyLanguages: next });
  };

  // Whether the server holds a saved copy of the holding message: the optional
  // item is done once anything under it has been saved. Until then the text on
  // screen is the built-in wording, offered as a suggestion.
  const holdingItem = readiness?.optional.find((item) => item.key === "holding_message") ?? null;

  /**
   * Land an action: bring the card's title to the top of the view, then mark
   * and focus the one field that was meant.
   *
   * Scrolled by hand rather than with scrollIntoView, because the result
   * notice is pinned over the top of the view and would cover the title.
   */
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jumpTo = useCallback((target: JumpTarget) => {
    const section = document.getElementById(target.section);
    if (!section) {
      // The card is on the other tab: open it there, and land on it once loaded.
      const home = CARD_PART[target.section];
      if (home && home !== part) router.push(`${SETUP_PART_HREF[home]}${JUMP_PREFIX}${encodeURIComponent(target.section)}/${encodeURIComponent(target.field)}`);
      return;
    }
    const view = section.closest<HTMLElement>(".view");
    if (!view) return;
    const field = document.getElementById(target.field) ?? section;
    // A fact folded away under "also learned" has to be unfolded to be seen.
    field.closest("details")?.setAttribute("open", "");
    const pinned = view.querySelector<HTMLElement>(".setup-notice")?.offsetHeight ?? 0;
    const anchor = field.closest(".kfacts__group") ?? section;
    const top = anchor.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop - pinned - 12;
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
  }, [part, router]);

  useEffect(() => () => { if (highlightTimer.current) clearTimeout(highlightTimer.current); }, []);

  // A jump that started on the other tab lands here once the cards are drawn.
  useEffect(() => {
    if (status !== "ready" || !window.location.hash.startsWith(JUMP_PREFIX)) return;
    const [section, field] = window.location.hash.slice(JUMP_PREFIX.length).split("/").map(decodeURIComponent);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (section && field && CARD_PART[section] === part) requestAnimationFrame(() => jumpTo({ section, field }));
  }, [status, part, jumpTo]);

  const openChat = useCallback(() => {
    setChatOpen(true);
    setChatFocus((value) => value + 1);
  }, []);

  /**
   * "Fix this" in the test chat. A fact opens for editing at once, wherever it
   * is listed and even when it is not (one a person already approved). The
   * chat stays open, and takes the focus back when the edit is saved, so the
   * owner can ask again and see whether it helped.
   */
  const fix = useCallback((target: FixTarget) => {
    if ("setting" in target) {
      jumpTo({ section: "holding", field: "holding-text-field" });
      return;
    }
    if ("sourceId" in target) {
      jumpTo({ section: "knowledge", field: `source-${target.sourceId}` });
      return;
    }
    const fact = facts.find((entry) => entry.id === target.factId);
    if (!fact) {
      jumpTo({ section: "knowledge", field: "knowledge-list" });
      return;
    }
    setFactText(fact.value);
    setEditingFact({ fact, fromChat: true });
  }, [facts, jumpTo]);

  return (
    <div className={`setup${chatOpen ? " setup--chat" : ""}`}>
      <div className="page-h">
        <div>
          <h2>{t(part === "knowledge" ? "nav.companyKnowledge" : "nav.agentSettings")}</h2>
          <p>{t(part === "knowledge" ? "setup.subtitle" : "setup.settingsSubtitle")}</p>
        </div>
        <div className="end">
          <button className="btn primary" type="button" aria-expanded={chatOpen} onClick={openChat}>
            <Icon name="i-chat" />{t("setup.tryButton")}
          </button>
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
          <button className="icon-btn end" type="button" aria-label={t("common.dismiss")} onClick={() => setNotice(null)}>
            <Icon name="i-x" size={14} />
          </button>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="alert crit" role="alert">
          <Icon name="i-alert" />
          <div>
            <b>{t("setup.loadError.title")}</b>
            <p>{t("setup.loadError.text")}</p>
          </div>
          <button className="btn sm end" type="button" onClick={() => { setStatus("loading"); load().catch(() => setStatus("error")); }}>
            {t("common.tryAgain")}
          </button>
        </div>
      ) : null}

      {!canManage && !canEditBehaviour ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>{t("setup.viewOnly.title")}</b>
            <p>{t("setup.viewOnly.text")}</p>
          </div>
        </div>
      ) : null}

      {/* The first load draws the page's shape, not an empty knowledge list
          or settings that read as off. */}
      {status === "loading" ? (
        <Loading label={t("common.loading")}>
          {part === "knowledge" ? (
            <div className="stack">
              <CardSkeleton rows={3} avatar />
              <div className="card sk-card">
                <div className="card-h"><Bone w={150} h={14} /></div>
                <TableSkeleton rows={4} cols={3} />
              </div>
            </div>
          ) : (
            <div className="grid-main">
              <div className="stack"><CardSkeleton rows={3} /><CardSkeleton rows={2} /></div>
              <div className="stack"><CardSkeleton rows={3} /></div>
            </div>
          )}
        </Loading>
      ) : null}

      {part === "knowledge" && status !== "loading" ? (
        <ReadinessCard
          readiness={readiness}
          canManage={canEditBehaviour}
          learning={busy === "learn"}
          onJump={jumpTo}
          onOpenChat={openChat}
          onStartLearning={() => void startLearning()}
        />
      ) : null}

      <div className={part === "settings" ? "grid-main setup-grid" : "setup-grid"} style={status === "loading" ? { display: "none" } : undefined}>
        <div className="stack">
          {part === "knowledge" ? (
          <div className="card" id="knowledge">
            <div className="card-h">
              <h2>{t("knowledge.title")}</h2>
              <span className="sub">
                {status === "ready"
                  ? t("knowledge.count", { used: approved.length, total: sources.length })
                  : status === "error" ? t("common.unavailable") : t("common.loading")}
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
                  title={t("knowledge.uploadHint")}
                  onClick={() => fileInput.current?.click()}
                >
                  {busy === "upload" ? t("knowledge.uploading") : t("knowledge.upload")}
                </button>
                <button
                  className="btn sm"
                  type="button"
                  disabled={!canManage || busy !== null || status !== "ready"}
                  onClick={() => setAddOpen(true)}
                >
                  <Icon name="i-plus" /> {t("knowledge.addAnswer")}
                </button>
              </div>
            </div>

            <KnowledgeFacts
              {...groups}
              sourceName={sourceName}
              canManage={canManage}
              busy={busy !== null}
              onConfirm={(fact) => void factAction(fact, () => knowledgeApi.approveKnowledgeFact(workspaceId!, fact.id), fact.risk === "money" ? "knowledge.confirm.confirmed" : "knowledge.other.approved")}
              onReject={(fact) => void factAction(fact, () => knowledgeApi.rejectKnowledgeFact(workspaceId!, fact.id), "knowledge.confirm.rejected")}
              onUndo={(fact) => void factAction(fact, () => knowledgeApi.undoAutoApproval(workspaceId!, fact.id), "knowledge.auto.undone")}
              onEdit={(fact) => { setFactText(fact.value); setEditingFact({ fact, fromChat: false }); }}
              onConfirmAll={() => setBulk({ kind: "confirm", facts: groups.toConfirm })}
              onApproveAll={() => setBulk({ kind: "approve", facts: groups.other })}
              onRejectAll={() => setBulk({ kind: "reject", facts: groups.other })}
            />

            {status === "ready" && sources.length > 0 && workspaceId ? (
              <KnowledgeSearchBox workspaceId={workspaceId} disabled={busy !== null} />
            ) : null}

            {status === "ready" && sources.length === 0 ? (
              <div className="empty" id="knowledge-list">
                <div className="empty-mark"><Icon name="i-chat" /></div>
                <b>{t("knowledge.empty.title")}</b>
                <p>{t("knowledge.empty.text")}</p>
              </div>
            ) : (
              <div className="tbl-wrap" id="knowledge-list">
                <table>
                  <thead>
                    <tr><th>{t("knowledge.sources.title")}</th><th>{t("knowledge.col.kind")}</th><th>{t("knowledge.col.updated")}</th><th /></tr>
                  </thead>
                  <tbody>
                    {sources.map((source) => {
                      const state = knowledgeApi.sourceStatus(source);
                      const kind = knowledgeApi.sourceKindKey(source);
                      return (
                        <tr key={source.id} id={`source-${source.id}`}>
                          <td><b>{source.title}</b></td>
                          <td className="muted">
                            {kind ? t(kind) : source.sourceType}
                            {" · "}
                            <span className={`pill ${state.tone}`}>{t(state.label)}</span>
                            {(() => {
                              const note = knowledgeApi.searchNote(source);
                              return note ? <div className="knowledge-search-note">{t(note.key, { count: note.count })}</div> : null;
                            })()}
                            {(() => {
                              const progress = knowledgeApi.learningProgress(source);
                              return progress ? (
                                <div className="knowledge-progress" role="status" aria-live="polite">
                                  {t("knowledge.progress.reading", { part: progress.part, total: progress.total })}
                                  {" · "}
                                  {t("knowledge.progress.facts", { count: progress.facts })}
                                  <progress max={progress.total} value={progress.part - 1} aria-hidden="true" />
                                </div>
                              ) : null;
                            })()}
                            {knowledgeApi.failedLearningParts(source).map((failed) => (
                              <div key={failed.index} className="knowledge-part-failed">
                                {t("knowledge.part.failed", { part: failed.part, reason: t(failed.reason) })}
                                {canManage ? (
                                  <>
                                    {" "}
                                    <button
                                      className="btn sm"
                                      type="button"
                                      disabled={busy !== null}
                                      onClick={() => void run(
                                        `${source.id}:part:${failed.index}`,
                                        () => knowledgeApi.retryKnowledgePart(workspaceId!, source.id, failed.index),
                                        t("knowledge.part.retrying", { part: failed.part, title: source.title }),
                                      )}
                                    >
                                      {t("knowledge.part.retry", { part: failed.part })}
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            ))}
                          </td>
                          <td className="muted" style={{ whiteSpace: "nowrap" }}>
                            {formatDay(source.updatedAt, locale)}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {knowledgeApi.isTableSource(source) ? (
                              <button className="btn sm" type="button" disabled={busy !== null} onClick={() => void openMapping(source)}>
                                {t("knowledge.source.columns")}
                              </button>
                            ) : null}
                            {canManage ? (
                              <>
                                {knowledgeApi.needsReadAgain(source) ? (
                                  <button
                                    className="btn sm"
                                    type="button"
                                    disabled={busy !== null}
                                    onClick={() => void run(
                                      source.id,
                                      () => knowledgeApi.reprocessKnowledgeSource(workspaceId!, source.id),
                                      (result) => knowledgeApi.learningInBackground(result)
                                        ? { tone: "ok", text: t("knowledge.source.readingBackground", { title: source.title }) }
                                        : knowledgeApi.learningFailed(result)
                                        ? { tone: "warn", text: t("knowledge.source.readAgainFailed", { title: source.title, reason: t(knowledgeApi.learningFailureKey(result.companyExtraction?.errorCode)) }) }
                                        : knowledgeApi.needsReadAgain(result)
                                        ? { tone: "warn", text: t("knowledge.source.readAgainNothing", { title: source.title }) }
                                        : t("knowledge.source.readAgainDone", { title: source.title }),
                                    )}
                                  >
                                    {t("knowledge.source.readAgain")}
                                  </button>
                                ) : null}
                                {source.approvalStatus === "approved" ? (
                                  <button
                                    className="btn sm"
                                    type="button"
                                    disabled={busy !== null}
                                    onClick={() => void run(
                                      source.id,
                                      () => knowledgeApi.unapproveKnowledgeSource(workspaceId!, source.id),
                                      t("knowledge.source.stopped", { title: source.title }),
                                    )}
                                  >
                                    {t("knowledge.source.stop")}
                                  </button>
                                ) : (
                                  <button
                                    className="btn primary sm"
                                    type="button"
                                    disabled={busy !== null || !knowledgeApi.canApproveSource(source)}
                                    title={(() => { const key = knowledgeApi.approveBlockedKey(source); return key ? t(key) : undefined; })()}
                                    onClick={() => void run(
                                      source.id,
                                      () => knowledgeApi.approveKnowledgeSource(workspaceId!, source.id),
                                      (result) => {
                                        // Approving has the agent answer whoever was waiting on
                                        // this; say how that went, in the same breath.
                                        const lines = followUpText(result.followUp);
                                        return { tone: "ok", text: t("knowledge.source.approved", { title: source.title }), ...(lines.length ? { lines } : {}) };
                                      },
                                    )}
                                  >
                                    {t("knowledge.source.approve")}
                                  </button>
                                )}
                                <button className="btn sm danger" type="button" disabled={busy !== null} onClick={() => setDeleting(source)}>
                                  {t("common.delete")}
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
          ) : null}

          {part === "knowledge" && status === "ready" ? (
            <CustomerQuestions
              questions={questions}
              canManage={canManage}
              busy={busy}
              onAnswer={answerQuestion}
              onSkip={(question) => void run(`question:${question.id}`, () => knowledgeApi.skipCustomerQuestion(workspaceId!, question.id), t("questions.skipped"))}
            />
          ) : null}

          {behaviour ? (
            <>
              {part === "knowledge" ? (
              <div className="card" id="learning">
                <div className="card-h"><h2>{t("learning.title")}</h2></div>
                <Toggle id="auto-approve" label={t("learning.auto.label")} hint={t("learning.auto.hint")} checked={behaviour.autoApproveLowRisk} disabled={behaviourDisabled}
                  onChange={(checked) => void saveBehaviour("auto-approve", { autoApproveLowRisk: checked })} />
                <Toggle id="team-replies" label={t("learning.team.label")} hint={t("learning.team.hint")} checked={behaviour.learnFromTeamReplies} disabled={behaviourDisabled}
                  onChange={(checked) => void saveBehaviour("team-replies", { learnFromTeamReplies: checked })} />
              </div>
              ) : null}

              {part === "settings" ? (
              <>
              <div className="card">
                <div className="card-h"><h2>{t("before.title")}</h2></div>
                <Toggle id="clarify" label={t("before.clarify.label")} hint={t("before.clarify.hint")} checked={behaviour.beforeFlagging.askClarifyingQuestion} disabled={behaviourDisabled}
                  onChange={(checked) => void saveBehaviour("clarify", { beforeFlagging: { askClarifyingQuestion: checked } })} />
                <Toggle id="contact" label={t("before.contact.label")} hint={t("before.contact.hint")} checked={behaviour.beforeFlagging.askForContact} disabled={behaviourDisabled}
                  onChange={(checked) => void saveBehaviour("contact", { beforeFlagging: { askForContact: checked } })} />
              </div>

              {/* The switch and the text it sends are one setting, so they sit
                  in one card: the switch in the header, the text under it. */}
              <div className="card" id="holding">
                <div className="card-h">
                  <h2>{t("holding.title")}</h2>
                  <div className="end setup-switch">
                    <label htmlFor="holding-switch">{t("holding.switch")}</label>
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
                  <p className="muted setup-lead">{t(behaviour.holdingMessage.enabled ? "holding.on" : "holding.off")}</p>
                  <LocalizedTextEditor
                    id="holding-text"
                    label={t("holding.text.label")}
                    hint={t("holding.text.hint")}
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
                      Object.keys(texts).length === agentSetupApi.LANGUAGES.length ? "holding.savedAll" : "holding.saved",
                    )}
                  />
                  <LocalizedTextEditor
                    id="person-text"
                    label={t("holding.person.label")}
                    hint={t("holding.person.hint")}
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
                <div className="card-h"><h2>{t("team.title")}</h2></div>
                <Toggle id="complaint" label={t("team.complaint.label")} hint={t("team.complaint.hint")} checked={behaviour.handoff.complaintEscalation} disabled={behaviourDisabled}
                  onChange={(checked) => void saveBehaviour("complaint", { handoff: { complaintEscalation: checked } })} />
                <div className="set-row">
                  <label htmlFor="max-questions">
                    {t("team.questions.label")}
                    <small>{t("team.questions.hint")}</small>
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
                <div className="card-h"><h2>{t("checkIn.title")}</h2></div>
                <Toggle id="check-in" label={t("checkIn.switch.label")} hint={t("checkIn.switch.hint")} checked={behaviour.willBuyCheckIn.enabled} disabled={behaviourDisabled}
                  onChange={(checked) => void saveBehaviour("check-in", { willBuyCheckIn: { enabled: checked } })} />
                <div className="card-b form">
                  <LocalizedTextEditor
                    id="check-in-text"
                    label={t("checkIn.text.label")}
                    hint={t("checkIn.text.hint")}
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
                <div className="card-h"><h2>{t("messages.title")}</h2></div>
                <div className="card-b form">
                  <LocalizedTextEditor
                    id="greeting"
                    label={t("messages.greeting.label")}
                    hint={t("messages.greeting.hint")}
                    value={behaviour.templates.greeting}
                    automatic={behaviour.templates.greeting.automatic}
                    maxLength={2000}
                    disabled={behaviourDisabled}
                    saving={busy === "greeting"}
                    onSave={(texts) => void saveBehaviour("greeting", { templates: { greeting: texts } })}
                  />
                  <LocalizedTextEditor
                    id="disclosure"
                    label={t("messages.disclosure.label")}
                    hint={t("messages.disclosure.hint")}
                    value={behaviour.templates.disclosure}
                    automatic={behaviour.templates.disclosure.automatic}
                    maxLength={2000}
                    disabled={behaviourDisabled}
                    saving={busy === "disclosure"}
                    onSave={(texts) => void saveBehaviour("disclosure", { templates: { disclosure: texts } })}
                  />
                  <LocalizedTextEditor
                    id="out-of-hours"
                    label={t("messages.outOfHours.label")}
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
              ) : null}
            </>
          ) : status === "ready" ? (
            <div className="alert warn">
              <Icon name="i-alert" />
              <div>
                <b>{t("setup.behaviourError.title")}</b>
                <p>{t("setup.behaviourError.text")}</p>
              </div>
            </div>
          ) : null}
        </div>

        {part === "settings" ? (
        <div className="stack">
          <div className="card" id="business">
            <div className="card-h"><h2>{t("basics.title")}</h2></div>
            <div className="card-b form">
              {useAllCount > 0 ? (
                <div className="sources-all" id="use-all-suggestions">
                  <button
                    className="btn primary sm"
                    type="button"
                    disabled={behaviourDisabled}
                    onClick={() => void saveBehaviour("use-all", useAllPatch, "basics.useAll.saved")}
                  >
                    {busy === "use-all" ? t("common.saving") : t("basics.useAll")}
                  </button>
                  <small>{t("basics.useAll.hint")}</small>
                </div>
              ) : null}
              <div className="field" id="field-company">
                <label htmlFor="company">
                  {t("basics.company.label")}
                  {suggestions?.companyName?.state === "empty" ? <span className="loc-text__state loc-text__state--suggested">{t("common.suggested")}</span> : null}
                </label>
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
                {suggestions?.companyName?.state === "empty" ? (
                  <div className="loc-text__acts">
                    <button
                      className="btn primary sm"
                      type="button"
                      disabled={behaviourDisabled}
                      onClick={() => void saveBehaviour("company", { companyName: suggestions.companyName!.value }, "basics.company.saved")}
                    >
                      {t("basics.company.use", { name: suggestions.companyName.value })}
                    </button>
                    <small>{t("basics.company.suggestedHint", { name: suggestions.companyName.value })}</small>
                  </div>
                ) : (
                  <>
                    {suggestions?.companyName?.state === "differs" ? (
                      <SourcesSay
                        text={t("basics.sources.say", { value: suggestions.companyName.value })}
                        action={t("basics.sources.use")}
                        disabled={behaviourDisabled}
                        onUse={() => void saveBehaviour("company", { companyName: suggestions.companyName!.value }, "basics.company.saved")}
                      />
                    ) : null}
                    <small>{t("basics.company.hint")}</small>
                  </>
                )}
              </div>

              {behaviour?.contactDetails !== undefined ? (
                <div className="field" id="field-contacts">
                  <label htmlFor="contacts">
                    {t("basics.contacts.label")}
                    {suggestions?.contactDetails?.state === "empty" ? <span className="loc-text__state loc-text__state--suggested">{t("common.suggested")}</span> : null}
                  </label>
                  <textarea
                    className="input"
                    id="contacts"
                    rows={2}
                    key={behaviour.contactDetails}
                    defaultValue={behaviour.contactDetails}
                    placeholder={suggestions?.contactDetails?.state === "empty" ? suggestions.contactDetails.value : undefined}
                    maxLength={1000}
                    disabled={behaviourDisabled}
                    onBlur={(event) => {
                      const value = event.target.value.trim();
                      if (value !== (behaviour.contactDetails ?? "").trim()) void saveBehaviour("contacts", { contactDetails: value }, "basics.contacts.saved");
                    }}
                  />
                  {suggestions?.contactDetails?.state === "empty" ? (
                    <div className="loc-text__acts">
                      <button
                        className="btn primary sm"
                        type="button"
                        disabled={behaviourDisabled}
                        onClick={() => void saveBehaviour("contacts", { contactDetails: suggestions.contactDetails!.value }, "basics.contacts.saved")}
                      >
                        {t("basics.contacts.use")}
                      </button>
                    </div>
                  ) : suggestions?.contactDetails?.state === "differs" ? (
                    <SourcesSay
                      text={t("basics.sources.say", { value: suggestions.contactDetails.value })}
                      action={t("basics.sources.use")}
                      disabled={behaviourDisabled}
                      onUse={() => void saveBehaviour("contacts", { contactDetails: suggestions.contactDetails!.value }, "basics.contacts.saved")}
                    />
                  ) : null}
                  <small>{t("basics.contacts.hint")}</small>
                </div>
              ) : null}

              {behaviour ? (
                <>
                  <div className="field" id="field-languages">
                    <span className="lbl">{t("basics.languages.label")}</span>
                    <div className="chips setup-chips" role="group" aria-label={t("basics.languages.label")}>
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
                            {t(label)}
                          </button>
                        );
                      })}
                    </div>
                    {suggestions?.replyLanguages ? (
                      <SourcesSay
                        text={t("basics.sources.say", { value: languageNames(suggestions.replyLanguages.value) })}
                        action={t("basics.sources.use")}
                        disabled={behaviourDisabled}
                        onUse={() => void saveBehaviour("languages", { replyLanguages: suggestions.replyLanguages!.value }, "basics.languages.saved")}
                      />
                    ) : null}
                    <small>{t("basics.languages.hint")}</small>
                  </div>

                  <div className="field" id="field-timezone">
                    <label htmlFor="timezone">
                      {t("basics.timezone.label")}
                      {behaviour.timezone ? null : <span className="loc-text__state loc-text__state--suggested">{t("common.suggested")}</span>}
                    </label>
                    {zones.length > 0 ? (
                      <select
                        className="input"
                        id="timezone"
                        // Nothing is stored yet: the picker starts on the
                        // suggestion, and choosing any zone saves that zone.
                        value={behaviour.timezone ?? suggestedZone}
                        disabled={behaviourDisabled}
                        onChange={(event) => {
                          if (event.target.value) void saveBehaviour("timezone", { timezone: event.target.value }, "basics.timezone.saved");
                        }}
                      >
                        {[behaviour.timezone, suggestedZone]
                          .filter((zone): zone is string => Boolean(zone) && !zones.includes(zone as string))
                          .map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
                        {zones.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
                      </select>
                    ) : (
                      <input
                        className="input"
                        id="timezone"
                        key={behaviour.timezone ?? ""}
                        defaultValue={behaviour.timezone ?? suggestedZone}
                        disabled={behaviourDisabled}
                        onBlur={(event) => {
                          const value = event.target.value.trim();
                          if (value && value !== behaviour.timezone && value !== suggestedZone) {
                            void saveBehaviour("timezone", { timezone: value }, "basics.timezone.saved");
                          }
                        }}
                      />
                    )}
                    {behaviour.timezone ? (
                      <small>{t("basics.timezone.hint")}</small>
                    ) : (
                      <div className="loc-text__acts">
                        <button
                          className="btn primary sm"
                          type="button"
                          disabled={behaviourDisabled}
                          onClick={() => void saveBehaviour("timezone", { timezone: suggestedZone }, "basics.timezone.saved")}
                        >
                          {t("basics.timezone.use", { zone: suggestedZone.replaceAll("_", " ") })}
                        </button>
                        <small>{t("basics.timezone.suggestedHint")}</small>
                      </div>
                    )}
                  </div>

                  <BusinessHoursEditor
                    value={behaviour.businessHours}
                    note={behaviour.hoursNote}
                    changedElsewhere={behaviour.hoursChangedElsewhere}
                    disabled={behaviourDisabled}
                    saving={busy === "hours"}
                    onSave={(businessHours) => void saveBehaviour("hours", { businessHours }, "hours.saved")}
                    suggestion={suggestions?.businessHours ?? null}
                    sourcesText={behaviour.fromSources?.hoursText ?? null}
                  />
                </>
              ) : null}
            </div>
          </div>

          {behaviour ? (
            <div className="card" id="voice">
              <div className="card-h"><h2>{t("voice.title")}</h2></div>
              <div className="card-b form">
                <div className="field" id="field-tone">
                  <span className="lbl">{t("voice.tone.label")}</span>
                  <div className="chips setup-chips" role="group" aria-label={t("voice.tone.label")}>
                    {agentSetupApi.TONE_PRESETS.map(({ key, label, hint }) => (
                      <button
                        key={key}
                        className="chip"
                        type="button"
                        title={t(hint)}
                        aria-pressed={behaviour.tonePreset === key}
                        disabled={behaviourDisabled}
                        onClick={() => {
                          if (behaviour.tonePreset !== key) void saveBehaviour("tone", { tonePreset: key });
                        }}
                      >
                        {t(label)}
                      </button>
                    ))}
                    <button
                      className="chip"
                      type="button"
                      title={t("voice.tone.custom.title")}
                      aria-pressed={behaviour.tonePreset === "custom"}
                      disabled={behaviourDisabled}
                      onClick={() => {
                        if (behaviour.tonePreset !== "custom") void saveBehaviour("tone", { tonePreset: "custom" });
                      }}
                    >
                      {t("voice.tone.custom")}
                    </button>
                  </div>
                  <small>
                    {behaviour.tonePreset === null
                      ? t("voice.tone.default")
                      : behaviour.tonePreset === "custom"
                        ? t("voice.tone.customHint")
                        : t(agentSetupApi.TONE_PRESETS.find((preset) => preset.key === behaviour.tonePreset)!.hint)}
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
        ) : null}
      </div>

      <TestChatDrawer
        open={chatOpen}
        workspaceId={workspaceId}
        canTest={canEditBehaviour}
        allowance={readiness?.testChat ?? null}
        focusSignal={chatFocus}
        onClose={() => setChatOpen(false)}
        onTested={() => void loadReadiness().catch(() => {})}
        onFix={fix}
      />

      {/* Add a question-and-answer source. Website and Instagram imports exist
          on the server; the Instagram one runs by itself when a channel connects. */}
      <ConfirmationDialog
        open={addOpen}
        title={t("knowledge.add.title")}
        description={t("knowledge.add.description")}
        confirmLabel={t("knowledge.addAnswer")}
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
            t("knowledge.source.added", { title: draft.title.trim() }),
          ).then(() => setDraft({ title: "", question: "", answer: "" }));
        }}
      >
        <div className="form">
          <div className="field">
            <label htmlFor="k-title">{t("knowledge.add.topic")}</label>
            <input className="input" id="k-title" value={draft.title}
              onChange={(event) => setDraft((d) => ({ ...d, title: event.target.value }))} />
          </div>
          <div className="field">
            <label htmlFor="k-question">{t("knowledge.add.question")}</label>
            <input className="input" id="k-question" value={draft.question}
              onChange={(event) => setDraft((d) => ({ ...d, question: event.target.value }))} />
          </div>
          <div className="field">
            <label htmlFor="k-answer">{t("knowledge.add.answer")}</label>
            <textarea className="input" id="k-answer" rows={4} value={draft.answer}
              onChange={(event) => setDraft((d) => ({ ...d, answer: event.target.value }))} />
          </div>
        </div>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={deleting !== null}
        title={t("knowledge.delete.title")}
        description={t("knowledge.delete.description", { title: deleting?.title ?? "" })}
        confirmLabel={t("common.delete")}
        loading={busy === deleting?.id}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const source = deleting;
          setDeleting(null);
          if (source) {
            void run(source.id, () => knowledgeApi.deleteKnowledgeSource(workspaceId!, source.id), t("knowledge.source.deleted", { title: source.title }));
          }
        }}
      />

      {/* Confirm all, Approve all, Reject all: every fact listed to be read, then one press for all of them. */}
      <ConfirmationDialog
        open={bulk !== null}
        title={t(BULK_WORDS[bulk?.kind ?? "confirm"].title)}
        description={t(BULK_WORDS[bulk?.kind ?? "confirm"].description)}
        confirmLabel={tn(BULK_WORDS[bulk?.kind ?? "confirm"].action, bulk?.facts.length ?? 0)}
        confirmVariant={bulk?.kind === "reject" ? "danger" : "primary"}
        loading={busy === `bulk-${bulk?.kind}`}
        disabled={!canManage || !bulk?.facts.length}
        onCancel={() => setBulk(null)}
        onConfirm={() => {
          if (!bulk?.facts.length) return;
          void runBulk(bulk.kind, bulk.facts).then((done) => { if (done) setBulk(null); });
        }}
      >
        <ul className="kfacts-review">
          {(bulk?.facts ?? []).map((fact) => (
            <li key={fact.id}>
              <span>{fact.value}</span>
              <small>{t(knowledgeApi.factGroupKey(fact))} · {t("knowledge.fact.from", { source: sourceName(fact) })}</small>
            </li>
          ))}
        </ul>
      </ConfirmationDialog>

      {/* Rewrite a fact. Saving is a person's approval: the agent uses this
          wording from then on, which is why there is no separate Confirm. */}
      <ConfirmationDialog
        open={editingFact !== null}
        title={t("knowledge.fact.edit.title")}
        description={t("knowledge.fact.edit.description")}
        confirmLabel={t("common.save")}
        confirmVariant="primary"
        loading={editingFact !== null && busy === `fact:${editingFact.fact.id}`}
        disabled={!canManage || !factText.trim() || factText.trim() === editingFact?.fact.value}
        onCancel={() => setEditingFact(null)}
        onConfirm={() => {
          const target = editingFact;
          if (!target) return;
          void factAction(target.fact, () => knowledgeApi.editKnowledgeFact(workspaceId!, target.fact.id, factText.trim()), "knowledge.fact.edit.saved")
            .then((saved) => {
              if (!saved) return;
              setEditingFact(null);
              // Back to the chat it came from, ready for the question again.
              if (target.fromChat) openChat();
            });
        }}
      >
        <div className="form">
          <div className="field">
            <label htmlFor="fact-text">{t("knowledge.fact.edit.label")}</label>
            <textarea className="input" id="fact-text" rows={4} maxLength={4000} value={factText} onChange={(event) => setFactText(event.target.value)} />
            {editingFact ? <small>{t("knowledge.fact.from", { source: sourceName(editingFact.fact) })}</small> : null}
          </div>
        </div>
      </ConfirmationDialog>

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
            t("knowledge.source.mappingSaved", { title: target.source.title }),
          ).then((saved) => { if (saved) setMapping(null); });
        }}
      />
    </div>
  );
}

/** A day and a month, in the console's language. */
function formatDay(iso: string | null, locale: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

/** A labelled switch row: the setting, a line saying what it does, and the switch. */
function Toggle({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="set-row">
      <label htmlFor={id}>
        {label}
        <small>{hint}</small>
      </label>
      <span className="sw">
        <input type="checkbox" role="switch" id={id} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <span />
      </span>
    </div>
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
  const { t } = useI18n();
  const [text, setText] = useState(value);
  return (
    <div className="field">
      <label htmlFor="instructions">{t("voice.instructions.label")}</label>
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
        {t("voice.instructions.hint")}
        {" "}<span className="tnum">{text.length}/{maxLength}</span>
      </small>
    </div>
  );
}

/** What the company knowledge says beside a value the owner set. Their value stays until they press Use. */
function SourcesSay({ text, action, disabled, onUse }: { text: string; action: string; disabled: boolean; onUse: () => void }) {
  return (
    <div className="sources-say">
      <small>{text}</small>
      <button className="btn sm" type="button" disabled={disabled} onClick={onUse}>{action}</button>
    </div>
  );
}
