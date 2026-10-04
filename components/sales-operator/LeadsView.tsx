"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import * as conversationsApi from "@/src/api/sales-operator/conversations";
import * as leadsApi from "@/src/api/sales-operator/leads";
import type { SalesLead } from "@/src/api/sales-operator/leads";
import { useAuth } from "@/src/providers/auth-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { initials } from "@/src/lib/initials";

/**
 * Leads, ported from V.leads() in docs/redesign/ydeck-console.html.
 *
 * Four of the mock's seven columns are not in the API today, and are omitted
 * rather than invented:
 *   - Interest and City: a list row has neither. Detail carries the customer's
 *     interests, but filling a column would mean one request per row.
 *   - Value: no field exists, and the update route has none either.
 *   - Customer: not on a list row. It is joined from the conversations list in
 *     one extra request, which is why it survives here.
 *
 * The stage chips show the server's own eleven statuses rather than the
 * console's five stages: that grouping is Q4 in the server's
 * open-questions.md and is still unapproved, so rolling statuses up now would
 * bake in a mapping nobody has signed off.
 */

const CONFLICT = "Someone else just changed this lead. Reload to see the latest.";

export function LeadsView() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const { canManage } = useSalesOperatorChannels();
  const workspaceId = workspace?.id ?? null;

  const [leads, setLeads] = useState<SalesLead[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [stage, setStage] = useState<string>("All");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** The row whose stage is being edited. A select per row would replace the
   *  colour-coded pill everywhere and lose status at a glance. */
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [list, conversations] = await Promise.all([
      leadsApi.listLeads(workspaceId, { limit: 50 }),
      // One request to put a name against each lead; a list row has no customer.
      conversationsApi.listConversations(workspaceId, { limit: 50 }).catch(() => null),
    ]);
    setLeads(list.leads);
    setNames(new Map(
      (conversations?.conversations ?? []).map((c) => [
        c.id,
        c.customer.displayName || c.customer.username || "Customer",
      ]),
    ));
    setStatus("ready");
  }, [workspaceId]);

  useEffect(() => { load().catch(() => setStatus("error")); }, [load]);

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

  if (status === "ready" && leads.length === 0) {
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
              <tr><th>Customer</th><th>Stage</th><th>Fit</th><th>Owner</th></tr>
            </thead>
            <tbody>
              {rows.map((lead) => {
                const name = names.get(lead.conversationId) ?? "Customer";
                const dots = leadsApi.fitDots(lead.score);
                return (
                  <tr key={lead.id}>
                    <td>
                      <div className="cell-p">
                        <span className="av">{initials(name)}</span>
                        {name}
                      </div>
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
                    </td>
                    <td>
                      <span className="score" aria-label={`Fit ${lead.score} of 100`}>
                        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= dots ? "on" : ""} />)}
                      </span>
                    </td>
                    <td className="muted">
                      {/* The workspace member list comes back empty, so a name
                          cannot be resolved from an id — and an id is not
                          something to put on screen. */}
                      {!lead.assignedManagerId
                        ? "Unassigned"
                        : lead.assignedManagerId === user?.id
                          ? "You"
                          : "A teammate"}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr><td colSpan={4} className="empty">No leads in this stage.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
