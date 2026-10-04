"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { ConfirmationDialog } from "@/components/account/ui";
import { YDeckApiError } from "@/src/api/client";
import * as configApi from "@/src/api/sales-operator/configuration";
import type { SalesConfiguration } from "@/src/api/sales-operator/configuration";
import * as knowledgeApi from "@/src/api/sales-operator/knowledge";
import type { KnowledgeSource } from "@/src/api/sales-operator/knowledge";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Agent setup, ported from V.setup() in docs/redesign/ydeck-console.html.
 *
 * "Approved answers" is Company Knowledge: the card lists real knowledge
 * sources and can add, approve, edit and delete them
 * (docs/server-contract/web-knowledge-guide.md). The rest of the screen reads
 * and saves the Sales configuration the console previously discarded.
 *
 * Deviations from the mock, each because the data does not exist:
 *   - the mock's "Answer" column shows answer text; the list route returns no
 *     content, so the column shows what the source is and its review state
 *     instead of fetching every source to fill it;
 *   - the mock's five fixed hand-over rules are replaced by the two the
 *     configuration actually has;
 *   - "Try the agent" is absent: there is no dry-run route, and a test that
 *     really messaged a customer would be worse than no test.
 */

const CONFLICT = "Someone else just changed this. Reload to see the latest.";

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

export function AgentSetupView() {
  const { workspace } = useWorkspace();
  const { canManage } = useSalesOperatorChannels();
  const workspaceId = workspace?.id ?? null;

  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [config, setConfig] = useState<SalesConfiguration | null>(null);
  const [revision, setRevision] = useState<number>(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [notice, setNotice] = useState<{ tone: "ok" | "warn" | "crit"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<KnowledgeSource | null>(null);
  const [draft, setDraft] = useState({ title: "", question: "", answer: "" });

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [list, configuration] = await Promise.all([
      knowledgeApi.listKnowledgeSources(workspaceId),
      configApi.getSalesConfiguration(workspaceId),
    ]);
    setSources(list);
    setConfig(configuration.configuration);
    setRevision(configuration.revision);
    setCompletedSteps(configuration.completedSteps ?? []);
    setStatus("ready");
  }, [workspaceId]);

  useEffect(() => { load().catch(() => setStatus("error")); }, [load]);

  /** Run a write, turning a conflict into a reload rather than a lost edit. */
  const run = useCallback(async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key);
    setNotice(null);
    try {
      await action();
      await load();
      setNotice({ tone: "ok", text: done });
    } catch (error) {
      if (error instanceof YDeckApiError && error.status === 409) {
        setNotice({ tone: "warn", text: CONFLICT });
        await load();
      } else if (error instanceof YDeckApiError && error.status === 403) {
        setNotice({ tone: "crit", text: "You don't have permission to change the agent's knowledge." });
      } else {
        setNotice({ tone: "crit", text: error instanceof YDeckApiError ? error.message : "That didn't work. Try again." });
      }
    } finally {
      setBusy(null);
    }
  }, [load]);

  const approved = sources.filter((source) => knowledgeApi.isUsableByAgent(source));
  const handoff = config?.handoff;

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

  return (
    <>
      <div className="page-h">
        <div>
          <h2>Agent setup</h2>
          <p>What Sales Agent may say, how it sounds and when it must hand over to a person.</p>
        </div>
      </div>

      {notice ? (
        <div className={`alert ${notice.tone === "ok" ? "info" : notice.tone}`} role="status">
          <Icon name={notice.tone === "ok" ? "i-check" : "i-alert"} />
          <div><b>{notice.text}</b></div>
        </div>
      ) : null}

      {!canManage ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>You can view the agent&apos;s setup</b>
            <p>Ask a workspace owner or admin to change its answers or rules.</p>
          </div>
        </div>
      ) : null}

      <div className="grid-main">
        <div className="stack">
          <div className="card">
            <div className="card-h">
              <h2>Approved answers</h2>
              <span className="sub">
                {status === "ready"
                  ? `${approved.length} in use of ${sources.length}`
                  : "Loading"}
              </span>
              <div className="end">
                <button
                  className="btn sm"
                  type="button"
                  disabled={!canManage || busy !== null}
                  onClick={() => setAddOpen(true)}
                >
                  <Icon name="i-plus" /> Add answer
                </button>
              </div>
            </div>

            {status === "ready" && sources.length === 0 ? (
              <div className="empty">
                <div className="empty-mark"><Icon name="i-chat" /></div>
                <b>No approved answers yet</b>
                <p>The agent only answers from this list. Start with delivery, prices and opening hours.</p>
              </div>
            ) : (
              <div className="tbl-wrap">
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
                            {SOURCE_KIND[source.sourceType] ?? source.sourceType}
                            {" · "}
                            <span className={`pill ${state.tone}`}>{state.label}</span>
                          </td>
                          <td className="muted" style={{ whiteSpace: "nowrap" }}>
                            {formatDate(source.updatedAt)}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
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
                                      `"${source.title}" is now used by the agent.`,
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

          <div className="card">
            <div className="card-h"><h2>Hand over to a person when…</h2></div>
            {/* Only the rules the configuration actually has. The mock shows
                five; three of them have no field behind them yet. */}
            <div className="set-row">
              <label htmlFor="complaint">
                A customer complains
                <small>Hand to your team immediately</small>
              </label>
              <span className="sw">
                <input
                  type="checkbox"
                  role="switch"
                  id="complaint"
                  checked={handoff?.complaintEscalation ?? false}
                  disabled={!canManage || busy !== null || !config}
                  onChange={(event) => config && void saveConfig({
                    ...config,
                    handoff: { ...config.handoff, complaintEscalation: event.target.checked },
                  })}
                />
                <span />
              </span>
            </div>
            <div className="set-row">
              <label htmlFor="holding">
                Tell the customer someone is coming
                <small>Sends a short holding message when the agent hands over</small>
              </label>
              <span className="sw">
                <input
                  type="checkbox"
                  role="switch"
                  id="holding"
                  checked={handoff?.holdingMessage?.enabled ?? false}
                  disabled={!canManage || busy !== null || !config || !config.handoff.holdingMessage}
                  onChange={(event) => config?.handoff.holdingMessage && void saveConfig({
                    ...config,
                    handoff: {
                      ...config.handoff,
                      holdingMessage: { ...config.handoff.holdingMessage, enabled: event.target.checked },
                    },
                  })}
                />
                <span />
              </span>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-h"><h2>Voice and language</h2></div>
            <div className="card-b form">
              <div className="field">
                <label htmlFor="tone">Tone</label>
                <input
                  className="input"
                  id="tone"
                  defaultValue={config?.behavior.tone ?? ""}
                  disabled={!canManage || !config}
                  onBlur={(event) => {
                    if (!config || event.target.value === config.behavior.tone) return;
                    void saveConfig({ ...config, behavior: { ...config.behavior, tone: event.target.value } });
                  }}
                />
                <small>How the agent should sound. Saved when you click away.</small>
              </div>

              <div className="field">
                <span className="lbl">Reply languages</span>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {config?.businessProfile.languages?.length
                    ? config.businessProfile.languages.join(", ")
                    : "Not set"}
                </p>
                <small>Set with the business profile.</small>
              </div>

              <div className="field">
                <span className="lbl">Business hours</span>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                  {config?.businessProfile.workingHours?.trim() || "Not set"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add a question-and-answer source. The guide's other five source types
          (file, company text, website, Instagram, plain text) exist on the
          server and are not surfaced yet. */}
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
    </>
  );
}
