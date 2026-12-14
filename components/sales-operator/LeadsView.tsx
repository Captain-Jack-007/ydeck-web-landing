"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import { LeadEditDialog, type LeadEdits } from "@/components/sales-operator/LeadEditDialog";
import * as leadsApi from "@/src/api/sales-operator/leads";
import type { SalesLead } from "@/src/api/sales-operator/leads";
import { useAuth } from "@/src/providers/auth-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { initials } from "@/src/lib/initials";
import { useI18n } from "@/src/providers/i18n-provider";
import { Bone, Loading } from "@/components/console/Skeleton";

/**
 * Leads, ported from V.leads() in docs/redesign/ydeck-console.html.
 *
 * Interest, City and Value can be filled either by a person or by the agent
 * reading what the customer wrote. The two are shown differently: the agent's
 * value is its reading of a chat, not a confirmed fact, so it carries a "from
 * the chat" marker and must never look like something a colleague checked.
 *
 * Empty is the normal state. The agent only records what a customer literally
 * wrote, so most leads have no Interest, City or Value — the cells read "—"
 * rather than being filled with a placeholder.
 *
 * The stage chips show the server's own eleven statuses rather than the
 * console's five: that grouping is Q4 in the server's open-questions.md and is
 * still unapproved, so rolling statuses up now would bake in a mapping nobody
 * has signed off.
 */

export function LeadsView() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { workspace, status: workspaceStatus, hasPermission } = useWorkspace();
  // Each action is gated on the permission its route checks. Members manage
  // leads; only owners and admins export.
  const canManage = hasPermission("sales_operator.lead.manage");
  const canExport = hasPermission("sales_operator.analytics.export");
  const workspaceId = workspace?.id ?? null;

  const [leads, setLeads] = useState<SalesLead[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<"forbidden" | "failed" | null>(null);
  const [stage, setStage] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState<"all" | "me" | "none">("all");
  const [editingLead, setEditingLead] = useState<SalesLead | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** The row whose stage is being edited. A select per row would replace the
   *  colour-coded pill everywhere and lose status at a glance. */
  const [editing, setEditing] = useState<string | null>(null);

  /** The server rejects a one-character q, so it is only sent from two. */
  const query = useMemo(() => ({
    limit: 50,
    ...(search.trim().length >= 2 ? { q: search.trim() } : {}),
    ...(owner === "all" ? {} : { managerId: owner }),
  }), [owner, search]);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const list = await leadsApi.listLeads(workspaceId, query);
    setLeads(list.leads);
    setLoadError(null);
    setStatus("ready");
  }, [query, workspaceId]);

  useEffect(() => {
    // Debounced: every keystroke would otherwise be a request, and a
    // one-character query is a guaranteed 400.
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      load().catch((error: unknown) => {
        setLoadError(error instanceof YDeckApiError && error.status === 403 ? "forbidden" : "failed");
        setStatus("error");
      });
    }, 250);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [load]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const lead of leads) map.set(lead.status, (map.get(lead.status) ?? 0) + 1);
    return map;
  }, [leads]);

  const stages = useMemo(
    () => ["All", ...leadsApi.LEAD_STATUSES.filter((s) => counts.has(s))],
    [counts],
  );

  const rows = stage === "All" ? leads : leads.filter((lead) => lead.status === stage);

  const changeStage = useCallback(async (lead: SalesLead, next: string) => {
    if (!workspaceId || next === lead.status) return;
    setBusy(lead.id);
    setNotice(null);
    try {
      await leadsApi.updateLead(workspaceId, lead.id, { status: next, expectedRevision: lead.revision });
      await load();
    } catch (error) {
      const key = error instanceof YDeckApiError ? leadsApi.leadWriteErrorKey(error, "stage") : null;
      if (key) {
        setNotice(t(key));
        if (error instanceof YDeckApiError && error.status === 409) await load();
      } else {
        setNotice(error instanceof YDeckApiError ? error.message : t("common.failed"));
      }
    } finally {
      setBusy(null);
    }
  }, [load, t, workspaceId]);

  const saveEdits = useCallback(async (edits: LeadEdits) => {
    const lead = editingLead;
    if (!workspaceId || !lead) return;
    setBusy(lead.id);
    setNotice(null);
    try {
      await leadsApi.updateLead(workspaceId, lead.id, { ...edits, expectedRevision: lead.revision });
      setEditingLead(null);
      await load();
    } catch (error) {
      const key = error instanceof YDeckApiError ? leadsApi.leadWriteErrorKey(error, "edit") : null;
      if (key && error instanceof YDeckApiError && error.status === 409) {
        // The agent can update a lead in the background, so a conflict here is
        // routine rather than a collision with a colleague. Refetch and let the
        // person look at the new values before retrying.
        setNotice(t(key));
        setEditingLead(null);
        await load();
      } else if (key) {
        setNotice(t(key));
      } else {
        setNotice(error instanceof YDeckApiError ? error.message : t("common.failed"));
      }
    } finally {
      setBusy(null);
    }
  }, [editingLead, load, t, workspaceId]);

  /** A status in the console's language; one the dictionary does not know keeps its own words. */
  const statusLabel = (value: string) => {
    const key = leadsApi.leadStatusKey(value);
    return key ? t(key) : leadsApi.leadStatusLabel(value);
  };

  // Viewers have no lead access; the list call would only be refused.
  if ((workspaceStatus === "ready" && !hasPermission("sales_operator.lead.read")) || loadError === "forbidden") {
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-lead" /></div>
          <b>{t("leads.error.noAccess.title")}</b>
          <p>{t("leads.error.noAccess.text")}</p>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-alert" /></div>
          <b>{t("leads.error.failed.title")}</b>
          <p>{t("leads.error.failed.text")}</p>
          <button className="btn" type="button" onClick={() => { setStatus("loading"); load().catch(() => setStatus("error")); }}>
            {t("leads.error.retry")}
          </button>
        </div>
      </div>
    );
  }

  if (status === "ready" && leads.length === 0 && !search && owner === "all") {
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-lead" /></div>
          <b>{t("leads.empty.title")}</b>
          <p>{t("leads.empty.text")}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-h">
        <div>
          <h2>{t("leads.title")}</h2>
          <p>{t("leads.subtitle")}</p>
        </div>
        <div className="end">
          <label className="search">
            <Icon name="i-search" size={15} />
            <input
              type="search"
              value={search}
              placeholder={t("leads.search")}
              aria-label={t("leads.search.label")}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <div className="seg" role="group" aria-label={t("leads.owner.label")}>
            {([["all", "leads.owner.all"], ["me", "leads.owner.me"], ["none", "leads.owner.none"]] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={owner === key} onClick={() => setOwner(key)}>
                {t(label)}
              </button>
            ))}
          </div>

          {/* Export needs analytics.export (owners and admins). Others are not
              shown a button that would only refuse them. */}
          {canExport && workspaceId ? (
            <button
              type="button"
              className="btn"
              disabled={busy === "export"}
              aria-busy={busy === "export"}
              onClick={() => {
                setNotice(null);
                setBusy("export");
                leadsApi.downloadLeadsExport(workspaceId, {
                  ...(stage === "All" ? {} : { status: stage }),
                  ...(search.trim().length >= 2 ? { q: search.trim() } : {}),
                  ...(owner === "all" ? {} : { managerId: owner }),
                })
                  .catch((error: unknown) => setNotice(error instanceof YDeckApiError ? error.message : t("common.failed")))
                  .finally(() => setBusy((current) => current === "export" ? null : current));
              }}
            >
              {t("leads.export")}
            </button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <div className="alert warn" role="status">
          <Icon name="i-alert" />
          <div><b>{notice}</b></div>
        </div>
      ) : null}

      {/* While the first list is on the way the counts are unknown, not 0. */}
      {status === "loading" ? (
        <Loading className="chips" label={t("leads.title")}>
          {[56, 84, 72].map((width, index) => <Bone key={index} w={width} h={30} r={999} />)}
        </Loading>
      ) : (
      <div className="chips">
        {stages.map((value) => (
          <button
            key={value}
            className="chip"
            type="button"
            aria-pressed={value === stage}
            onClick={() => setStage(value)}
          >
            {value === "All" ? t("leads.all") : statusLabel(value)}
            <b>{value === "All" ? leads.length : counts.get(value) ?? 0}</b>
          </button>
        ))}
      </div>
      )}

      <div className="card">
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("leads.col.customer")}</th><th>{t("leads.col.interest")}</th><th>{t("leads.col.city")}</th>
                <th>{t("leads.col.stage")}</th><th>{t("leads.col.fit")}</th><th>{t("leads.col.owner")}</th><th className="num">{t("leads.col.value")}</th><th />
              </tr>
            </thead>
            <tbody>
              {status === "loading" ? Array.from({ length: 5 }, (_, row) => (
                <tr key={`sk-${row}`} aria-hidden>
                  <td><div className="cell-p"><Bone w={28} h={28} r={999} /><Bone w={`${60 - (row % 3) * 10}%`} h={12} /></div></td>
                  {Array.from({ length: 6 }, (_, col) => <td key={col}><Bone w={`${45 + ((row + col) % 3) * 15}%`} h={12} /></td>)}
                  <td />
                </tr>
              )) : rows.map((lead) => {
                const name = lead.customer?.displayName || lead.customer?.username || t("leads.customer");
                const dots = leadsApi.fitDots(lead.score);
                // The agent's two fixed lines are translated; a person's own line, or the one that
                // quotes the customer's question, is shown as it was written.
                const nextActionKey = leadsApi.nextActionKey(lead);
                const nextAction = nextActionKey ? t(nextActionKey) : lead.nextAction;
                const lostReason = leadsApi.lostReasonKey(lead);
                return (
                  <tr key={lead.id}>
                    <td>
                      <div className="cell-p">
                        <span className="av">{initials(name)}</span>
                        <span style={{ minWidth: 0 }}>
                          {name}
                          {leadsApi.isReadyToBuy(lead) ? (
                            <span className="lead-tag" title={t("leads.readyToBuy.hint")}>{t("leads.readyToBuy")}</span>
                          ) : null}
                          {nextAction ? (
                            <small className={`lead-next${lead.nextActionSetBy === "agent" ? " lead-next--agent" : ""}`}>
                              {lead.nextActionSetBy === "agent" ? <Icon name="i-info" size={12} /> : null}
                              {nextAction}
                            </small>
                          ) : null}
                          {lead.waitingSince ? <small className="lead-waiting">{t("leads.waiting")}</small> : null}
                        </span>
                      </div>
                    </td>
                    <td className="muted">
                      <FieldValue text={lead.interest} setBy={lead.interestSetBy} />
                    </td>
                    <td className="muted">
                      <FieldValue text={lead.city} setBy={lead.citySetBy} />
                    </td>
                    <td>
                      {canManage && !leadsApi.isClosedLead(lead) && editing === lead.id ? (
                        <select
                          className="input"
                          value={lead.status}
                          disabled={busy !== null}
                          autoFocus
                          aria-label={t("leads.stage.label", { name })}
                          onBlur={() => setEditing(null)}
                          onChange={(event) => {
                            setEditing(null);
                            void changeStage(lead, event.target.value);
                          }}
                        >
                          {leadsApi.LEAD_STATUSES.map((value) => (
                            <option key={value} value={value}>{statusLabel(value)}</option>
                          ))}
                        </select>
                      ) : canManage && !leadsApi.isClosedLead(lead) ? (
                        <button
                          className="pill-btn"
                          type="button"
                          disabled={busy !== null}
                          aria-label={t("leads.stage.change", { name, stage: statusLabel(lead.status) })}
                          onClick={() => setEditing(lead.id)}
                        >
                          <span className={`pill ${leadsApi.leadStatusTone(lead.status)}`}>
                            {statusLabel(lead.status)}
                          </span>
                        </button>
                      ) : (
                        <span
                          className={`pill ${leadsApi.leadStatusTone(lead.status)}`}
                          title={canManage && leadsApi.isClosedLead(lead) ? t("leads.stage.closed") : undefined}
                        >
                          {statusLabel(lead.status)}
                        </span>
                      )}
                      {/* Only the agent records a reason, from what the customer
                          wrote; a stage a person chose has none to show. */}
                      {lostReason ? (
                        <small className="lead-lost">
                          {t(lostReason)}
                          {lead.lostReasonSetBy === "agent" ? ` · ${t("leads.fromChat")}` : ""}
                        </small>
                      ) : null}
                    </td>
                    <td>
                      <span className="score" aria-label={t("leads.fit", { score: lead.score })}>
                        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= dots ? "on" : ""} />)}
                      </span>
                    </td>
                    <td className="muted">{lead.assignee?.displayName ?? t("leads.unassigned")}</td>
                    <td className="num tnum">
                      <FieldValue text={leadsApi.formatLeadValue(lead.value)} setBy={lead.value ? lead.valueSetBy : null} />
                    </td>
                    <td>
                      {canManage ? (
                        <button className="btn sm" type="button" disabled={busy !== null} onClick={() => setEditingLead(lead)}>
                          {t("common.edit")}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {status !== "loading" && rows.length === 0 ? (
                <tr><td colSpan={8} className="empty">{t("leads.noMatch")}</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <LeadEditDialog
        lead={editingLead}
        busy={busy === editingLead?.id}
        onCancel={() => setEditingLead(null)}
        onSave={(edits) => void saveEdits(edits)}
      />
    </>
  );
}

/**
 * A field value with where it came from.
 *
 * The agent's reading of a chat must not look like something a colleague
 * checked, so it carries a marker. A person's value is shown plainly.
 */
function FieldValue({ text, setBy }: { text: string | null; setBy: "agent" | "person" | null }) {
  const { t } = useI18n();
  if (!text || text === "—") return <>—</>;
  if (setBy !== "agent") return <>{text}</>;
  return (
    <span className="from-chat" title={t("leads.fromChat.hint")}>
      {text}
      <em>{t("leads.fromChat")}</em>
    </span>
  );
}
