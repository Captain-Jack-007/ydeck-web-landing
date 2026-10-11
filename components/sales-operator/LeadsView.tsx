"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import { LeadEditDialog, type LeadEdits } from "@/components/sales-operator/LeadEditDialog";
import * as leadsApi from "@/src/api/sales-operator/leads";
import type { SalesLead } from "@/src/api/sales-operator/leads";
import { useAuth } from "@/src/providers/auth-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { initials } from "@/src/lib/initials";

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

const CONFLICT = "Someone else just changed this lead. Reload to see the latest.";

export function LeadsView() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const { canManage } = useSalesOperatorChannels();
  const workspaceId = workspace?.id ?? null;

  const [leads, setLeads] = useState<SalesLead[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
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
    setStatus("ready");
  }, [query, workspaceId]);

  useEffect(() => {
    // Debounced: every keystroke would otherwise be a request, and a
    // one-character query is a guaranteed 400.
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { load().catch(() => setStatus("error")); }, 250);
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
      if (error instanceof YDeckApiError && error.status === 409) {
        setNotice(CONFLICT);
        await load();
      } else if (error instanceof YDeckApiError && error.status === 403) {
        setNotice("You don't have permission to change a lead's stage.");
      } else {
        setNotice(error instanceof YDeckApiError ? error.message : "That didn't work. Try again.");
      }
    } finally {
      setBusy(null);
    }
  }, [load, workspaceId]);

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
      if (error instanceof YDeckApiError && error.status === 409) {
        // The agent can update a lead in the background, so a conflict here is
        // routine rather than a collision with a colleague. Refetch and let the
        // person look at the new values before retrying.
        setNotice(CONFLICT);
        setEditingLead(null);
        await load();
      } else if (error instanceof YDeckApiError && error.status === 403) {
        setNotice("You don't have permission to edit a lead.");
      } else {
        setNotice(error instanceof YDeckApiError ? error.message : "That didn't work. Try again.");
      }
    } finally {
      setBusy(null);
    }
  }, [editingLead, load, workspaceId]);

  if (status === "ready" && leads.length === 0 && !search && owner === "all") {
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-lead" /></div>
          <b>No leads yet</b>
          <p>
            Sales Agent records interest and budget as it talks to customers. Qualified leads appear
            here for your team.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-h">
        <div>
          <h2>Leads</h2>
          <p>Customers Sales Agent identified, with stage, fit and owner.</p>
        </div>
        <div className="end">
          <label className="search">
            <Icon name="i-search" size={15} />
            <input
              type="search"
              value={search}
              placeholder="Search customers"
              aria-label="Search leads by customer name"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <div className="seg" role="group" aria-label="Owner">
            {([["all", "Anyone"], ["me", "Mine"], ["none", "Unassigned"]] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={owner === key} onClick={() => setOwner(key)}>
                {label}
              </button>
            ))}
          </div>

          {/* Members and viewers get a 403 from the export route, so they are
              not shown a button that would only refuse them. */}
          {canManage && workspaceId ? (
            <a
              className="btn"
              href={leadsApi.leadsExportUrl(workspaceId, {
                ...(stage === "All" ? {} : { status: stage }),
                ...(search.trim().length >= 2 ? { q: search.trim() } : {}),
                ...(owner === "all" ? {} : { managerId: owner }),
              })}
              download
            >
              Export CSV
            </a>
          ) : null}
        </div>
      </div>

      {notice ? (
        <div className="alert warn" role="status">
          <Icon name="i-alert" />
          <div><b>{notice}</b></div>
        </div>
      ) : null}

      <div className="chips">
        {stages.map((value) => (
          <button
            key={value}
            className="chip"
            type="button"
            aria-pressed={value === stage}
            onClick={() => setStage(value)}
          >
            {value === "All" ? "All" : leadsApi.leadStatusLabel(value)}
            <b>{value === "All" ? leads.length : counts.get(value) ?? 0}</b>
          </button>
        ))}
      </div>

      <div className="card">
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th><th>Interest</th><th>City</th>
                <th>Stage</th><th>Fit</th><th>Owner</th><th className="num">Value</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((lead) => {
                const name = lead.customer?.displayName || lead.customer?.username || "Customer";
                const dots = leadsApi.fitDots(lead.score);
                const nextAction = leadsApi.nextActionText(lead);
                return (
                  <tr key={lead.id}>
                    <td>
                      <div className="cell-p">
                        <span className="av">{initials(name)}</span>
                        <span style={{ minWidth: 0 }}>
                          {name}
                          {leadsApi.isReadyToBuy(lead) ? (
                            <span className="lead-tag" title="The customer said they will order.">Ready to buy</span>
                          ) : null}
                          {nextAction ? (
                            <small className={`lead-next${lead.nextActionSetBy === "agent" ? " lead-next--agent" : ""}`}>
                              {lead.nextActionSetBy === "agent" ? <Icon name="i-info" size={12} /> : null}
                              {nextAction}
                            </small>
                          ) : null}
                          {lead.waitingSince ? <small className="lead-waiting">Waiting for a person</small> : null}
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
                      {canManage && editing === lead.id ? (
                        <select
                          className="input"
                          value={lead.status}
                          disabled={busy !== null}
                          autoFocus
                          aria-label={`Stage for ${name}`}
                          onBlur={() => setEditing(null)}
                          onChange={(event) => {
                            setEditing(null);
                            void changeStage(lead, event.target.value);
                          }}
                        >
                          {leadsApi.LEAD_STATUSES.map((value) => (
                            <option key={value} value={value}>{leadsApi.leadStatusLabel(value)}</option>
                          ))}
                        </select>
                      ) : canManage ? (
                        <button
                          className="pill-btn"
                          type="button"
                          disabled={busy !== null}
                          aria-label={`Stage for ${name}: ${leadsApi.leadStatusLabel(lead.status)}. Change it.`}
                          onClick={() => setEditing(lead.id)}
                        >
                          <span className={`pill ${leadsApi.leadStatusTone(lead.status)}`}>
                            {leadsApi.leadStatusLabel(lead.status)}
                          </span>
                        </button>
                      ) : (
                        <span className={`pill ${leadsApi.leadStatusTone(lead.status)}`}>
                          {leadsApi.leadStatusLabel(lead.status)}
                        </span>
                      )}
                      {/* Only the agent records a reason, from what the customer
                          wrote; a stage a person chose has none to show. */}
                      {leadsApi.lostReasonLabel(lead) ? (
                        <small className="lead-lost">
                          {leadsApi.lostReasonLabel(lead)}
                          {lead.lostReasonSetBy === "agent" ? " · from the chat" : ""}
                        </small>
                      ) : null}
                    </td>
                    <td>
                      <span className="score" aria-label={`Fit ${lead.score} of 100`}>
                        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= dots ? "on" : ""} />)}
                      </span>
                    </td>
                    <td className="muted">{lead.assignee?.displayName ?? "Unassigned"}</td>
                    <td className="num tnum">
                      <FieldValue text={leadsApi.formatLeadValue(lead.value)} setBy={lead.value ? lead.valueSetBy : null} />
                    </td>
                    <td>
                      {canManage ? (
                        <button className="btn sm" type="button" disabled={busy !== null} onClick={() => setEditingLead(lead)}>
                          Edit
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr><td colSpan={8} className="empty">No leads match.</td></tr>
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
  if (!text || text === "—") return <>—</>;
  if (setBy !== "agent") return <>{text}</>;
  return (
    <span className="from-chat" title="Sales Agent read this from the conversation. It is not confirmed.">
      {text}
      <em>from the chat</em>
    </span>
  );
}
