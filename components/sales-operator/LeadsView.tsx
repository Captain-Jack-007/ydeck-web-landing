"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { YDeckApiError } from "@/src/api/client";
import * as leadsApi from "@/src/api/sales-operator/leads";
import type { SalesLead } from "@/src/api/sales-operator/leads";
import { useAuth } from "@/src/providers/auth-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { initials } from "@/src/lib/initials";

/**
 * Leads, ported from V.leads() in docs/redesign/ydeck-console.html.
 *
 * All seven of the mock's columns are present: the server added `customer`,
 * `value`, `interest` and `city` to a list row on request, which also removed
 * the extra conversations fetch this page used to make just to resolve names.
 *
 * Value, interest and city are entered by a person — the agent never fills
 * them — so they read "—" on a fresh workspace by design.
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
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** The row whose stage is being edited. A select per row would replace the
   *  colour-coded pill everywhere and lose status at a glance. */
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const list = await leadsApi.listLeads(workspaceId, { limit: 50 });
    setLeads(list.leads);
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
        {/* Members and viewers get a 403 from the export route, so they are not
            shown a button that would only refuse them. */}
        {canManage && workspaceId ? (
          <div className="end">
            <a
              className="btn"
              href={leadsApi.leadsExportUrl(workspaceId, stage === "All" ? {} : { status: stage })}
              download
            >
              Export CSV
            </a>
          </div>
        ) : null}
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
                <th>Stage</th><th>Fit</th><th>Owner</th><th className="num">Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((lead) => {
                const name = lead.customer?.displayName || lead.customer?.username || "Customer";
                const dots = leadsApi.fitDots(lead.score);
                return (
                  <tr key={lead.id}>
                    <td>
                      <div className="cell-p">
                        <span className="av">{initials(name)}</span>
                        {name}
                      </div>
                    </td>
                    <td className="muted">{lead.interest ?? "—"}</td>
                    <td className="muted">{lead.city ?? "—"}</td>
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
                    <td className="num tnum">{leadsApi.formatLeadValue(lead.value)}</td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr><td colSpan={7} className="empty">No leads in this stage.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
