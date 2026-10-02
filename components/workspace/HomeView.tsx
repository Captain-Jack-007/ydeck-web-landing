"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { useFeature } from "@/src/providers/features-provider";
import { listWorkspaceMembers } from "@/src/api/workspace";
import { groupDevices, resolveAgentStatus } from "@/src/lib/agent-status";
import { getDesktopConnectionSummary } from "@/src/lib/desktop-portal";
import {
  resolveAutoReplies,
  resolveChecklist,
  resolveHomeMeters,
  resolveHomeSubtitle,
  resolvePlanName,
  resolvePlanRenewal,
} from "@/src/lib/home-model";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";
import { overviewAttentionItems } from "@/src/lib/sales-operator-overview";
import { workspaceDisplayName } from "@/src/lib/workspace-name";
import { resolveAttentionItems } from "@/src/lib/workspace-attention";
import { useAccount } from "@/src/providers/account-provider";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useDevices } from "@/src/providers/device-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Home, ported from V.home() in docs/redesign/ydeck-console.html.
 *
 * Same elements, nesting, class names and copy as the mock; demo values are
 * replaced with real hooks. The mock branches on its "Workspace data" toggle;
 * here the same branch is decided by the data — an unfinished setup gets the
 * checklist, a finished one gets the attention list.
 *
 * Two blocks in the mock's finished-workspace branch ("Sales Agent results" and
 * "Conversations per day") need conversation data no endpoint provides. The
 * mock marks them "Next" itself. They render as layout with no figures, behind
 * the preview flag, so nothing is invented and nothing fake ships.
 */

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Member count for the "Invite a teammate" step; null while unknown. */
function useMemberCount(workspaceId: string | null) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!workspaceId) { setCount(null); return; }
    let active = true;
    listWorkspaceMembers(workspaceId)
      .then((members) => { if (active) setCount(members.length); })
      .catch(() => { if (active) setCount(null); });
    return () => { active = false; };
  }, [workspaceId]);
  return count;
}

function Meter({ label, used, limit, zero }: { label: string; used: number; limit: number | null; zero?: string }) {
  if (!limit) {
    return (
      <div className="usage-row">
        <div className="l"><span>{label}</span><span>{zero ?? "—"}</span></div>
        <div className="meter"><i style={{ width: 0 }} /></div>
      </div>
    );
  }
  const percent = Math.min(100, (used / limit) * 100);
  return (
    <div className="usage-row">
      <div className="l">
        <span>{label}</span>
        <span>{used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}</span>
      </div>
      <div
        className={`meter${percent >= 90 ? " warn" : ""}`}
        role="meter"
        aria-valuenow={used}
        aria-valuemax={limit}
        aria-label={label}
      >
        <i style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function HomeView() {
  const conversationsEnabled = useFeature("conversations");
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const { security, securityStatus } = useAccount();
  const { summary, status: billingStatus } = useBilling();
  const { devices, status: devicesStatus } = useDevices();
  const { connections, status: channelsStatus, error: channelsError, instagramEnabled, overview } = useSalesOperatorChannels();

  const [greeting, setGreeting] = useState("Welcome back");
  useEffect(() => { setGreeting(greetingFor(new Date().getHours())); }, []);

  const memberCount = useMemberCount(workspace?.id ?? null);
  const grouped = groupDevices(devices);
  const desktop = getDesktopConnectionSummary(devices, devicesStatus);
  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled });
  const connectedChannels = connections.filter((channel) => isChannelConnected(channel.status)).length;

  const securityLoaded = securityStatus === "ready" || securityStatus === "error";
  const emailVerified = security?.emailVerified ?? (securityLoaded ? user?.emailVerified ?? null : null);
  const methods = security?.authenticationMethods ?? user?.authenticationMethods ?? null;
  const passwordConfigured = security?.passwordConfigured ?? (methods ? methods.includes("email_password") : null);

  const steps = resolveChecklist({
    computerCount: grouped.computerCount,
    emailVerified,
    passwordConfigured,
    connectedChannelCount: connectedChannels,
    memberCount,
    authenticationMethods: methods,
  });
  const done = steps.filter((step) => step.done).length;
  const setupComplete = done === steps.length;

  // Server-reported items first: a failed reply or a customer waiting is more
  // urgent than anything derived locally.
  const attention = [
    ...overviewAttentionItems(overview, { conversationsAvailable: conversationsEnabled }),
    ...resolveAttentionItems({
      channels: connections, channelsStatus, channelsError, desktop, devices, instagramEnabled, now: Date.now(),
    }),
  ].filter((item) => (setupComplete ? true : item.kind === "fault"));

  // The server counts conversations a person still has to answer. This was
  // being fetched and discarded, so Home showed "—" for a number it had.
  const waiting = overview?.waitingForManager ?? null;

  const ready = channelsStatus === "ready" && devicesStatus !== "loading" && securityLoaded;
  const subtitle = resolveHomeSubtitle({
    workspaceName: workspaceDisplayName(workspace, user),
    setupComplete,
    connectedChannelCount: connectedChannels,
    ready,
    faultCount: attention.filter((item) => item.kind === "fault").length,
    waiting,
  });

  const meters = resolveHomeMeters({ usage: summary?.usage ?? [], memberCount, connectedChannelCount: connectedChannels });
  const slides = meters.find((meter) => meter.id === "slides");
  const firstName = user?.displayName?.trim().split(/\s+/)[0] ?? null;
  const olderPairings = grouped.pairingCount - grouped.computerCount;

  /* --- The two side cards, identical in both branches ---------------------- */

  const productCards = (
    <>
      <div className="card">
        <div className="prod">
          <div className="prod-top">
            <span className="prod-ic"><svg aria-hidden><use href="#yw" /></svg></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>Sales Agent</b>
              <div className="muted" style={{ fontSize: 13 }}>Customer conversations on connected channels</div>
            </div>
            <span className={`pill ${agent.tone}`}>{agent.label}</span>
          </div>
          <dl>
            <div><dt>Channels</dt><dd>{connectedChannels}</dd></div>
            <div><dt>Auto-replies</dt><dd>{resolveAutoReplies(connections)}</dd></div>
            <div><dt>Waiting</dt><dd>{waiting ?? "—"}</dd></div>
          </dl>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className={connectedChannels ? "btn sm" : "btn primary sm"} href="/sales-operator/channels">
              {connectedChannels ? "Channels" : "Connect a channel"}
            </Link>
            {conversationsEnabled && waiting !== null && waiting > 0 ? (
              <Link className="btn sm" href="/sales-operator/conversations">Conversations</Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="prod">
          <div className="prod-top">
            <span className="prod-ic dk"><Icon name="i-desktop" /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>YDeck Desktop</b>
              <div className="muted" style={{ fontSize: 13 }}>Documents into editable presentations</div>
            </div>
            <span className={`pill ${grouped.computerCount ? "ok" : "idle"}`}>
              {grouped.computerCount ? "Connected" : "Not paired"}
            </span>
          </div>
          <dl>
            <div><dt>Computers</dt><dd>{grouped.computerCount}</dd></div>
            <div><dt>Pairings</dt><dd>{grouped.pairingCount}</dd></div>
            <div>
              <dt>Slides</dt>
              <dd className="tnum">
                {(slides?.used ?? 0).toLocaleString("en-US")}
                {slides?.limit
                  ? <span className="muted" style={{ fontWeight: 500, fontSize: 12.5 }}> / {slides.limit.toLocaleString("en-US")}</span>
                  : null}
              </dd>
            </div>
          </dl>
          {olderPairings > 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {olderPairings} older pairing{olderPairings > 1 ? "s" : ""} for the same computer can be tidied up.
            </p>
          ) : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className="btn sm" href="/settings/devices">Devices</Link>
            <Link className="btn sm" href="/desktop-portal">Desktop overview</Link>
          </div>
        </div>
      </div>
    </>
  );

  const planCard = (
    <div className="card">
      <div className="card-h">
        <h2>Plan and usage</h2>
        <div className="end">
          <Link className="link" href="/settings/billing">Billing <Icon name="i-arrow" size={14} /></Link>
        </div>
      </div>
      <div className="card-b usage">
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <b style={{ fontSize: 18 }}>{resolvePlanName(summary, billingStatus)}</b>
          <span className="muted" style={{ fontSize: 13 }}>{resolvePlanRenewal(summary)}</span>
        </div>
        {meters.map((meter) => (
          <Meter key={meter.id} label={meter.label} used={meter.used} limit={meter.limit} zero={meter.zeroLabel} />
        ))}
      </div>
    </div>
  );

  const greet = (
    <div className="hello">
      <div>
        <h2>{firstName ? `${greeting}, ${firstName}` : greeting}</h2>
        <p>{subtitle}</p>
      </div>
      {!setupComplete ? (
        <div className="end">
          <Link className="btn primary" href="/sales-operator/channels">
            <Icon name="i-chan" /> Connect a channel
          </Link>
        </div>
      ) : null}
    </div>
  );

  /* --- Branch: setup unfinished -------------------------------------------- */

  if (!setupComplete) {
    return (
      <>
        {greet}
        <div className="grid-main">
          <div className="stack">
            <div className="card">
              <div className="card-h">
                <h2>Get your workspace ready</h2>
                <div className="end">
                  <span className="mono muted" style={{ fontSize: 12.5 }}>{done} of {steps.length} done</span>
                </div>
              </div>
              <div className="card-b" style={{ paddingBottom: 4 }}>
                <div className="progress">
                  <div
                    className="meter"
                    role="progressbar"
                    aria-valuenow={done}
                    aria-valuemin={0}
                    aria-valuemax={steps.length}
                    aria-label="Setup progress"
                  >
                    <i style={{ width: `${(done / steps.length) * 100}%` }} />
                  </div>
                </div>
              </div>
              <ul className="checklist">
                {steps.map((step) => (
                  <li key={step.id} className={step.done ? "done" : ""}>
                    <span className="ck">{step.done ? <Icon name="i-check" size={14} /> : null}</span>
                    <div><b>{step.title}</b><p>{step.text}</p></div>
                    {step.done ? null : <Link className="btn sm" href={step.href}>{step.action}</Link>}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <div className="card-h"><h2>Agent activity</h2></div>
              <div className="empty">
                <div className="empty-mark"><Icon name="i-activity" /></div>
                <b>Nothing to supervise yet</b>
                <p>Once Sales Agent is answering on a channel, every reply, escalation and handoff appears here.</p>
                <Link className="btn primary" href="/sales-operator/channels">Connect a channel</Link>
              </div>
            </div>
          </div>

          <div className="stack">{productCards}{planCard}</div>
        </div>
      </>
    );
  }

  /* --- Branch: set up ------------------------------------------------------ */

  const critical = attention.some((item) => item.tone === "critical");

  return (
    <>
      {greet}
      <div className="grid-main">
        <div className="stack">
          <div className="card">
            <div className="card-h">
              <h2>Needs attention</h2>
              <div className="end">
                {attention.length
                  ? (
                    <span className={`pill ${critical ? "crit" : "warn"}`}>
                      {attention.length} item{attention.length > 1 ? "s" : ""}
                    </span>
                  )
                  : <span className="pill ok">All clear</span>}
              </div>
            </div>
            {attention.length ? (
              <ul className="attn">
                {attention.map((item) => (
                  <li key={item.id}>
                    <span className={`ai ${item.tone === "critical" ? "crit" : item.tone === "warning" ? "warn" : "info"}`}>
                      <Icon name={item.tone === "info" ? "i-info" : "i-alert"} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <b>{item.title}</b>
                      <p>{item.description}</p>
                    </div>
                    {item.href ? <Link className="btn sm" href={item.href}>{item.actionLabel}</Link> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">
                <div className="empty-mark"><Icon name="i-check" /></div>
                <b>Nothing needs you right now</b>
                <p>Escalations, channel problems and setup steps show up here.</p>
              </div>
            )}
          </div>

          {/* The mock marks both of these "Next". They need conversation data no
              endpoint provides, so the layout is here and the figures are not —
              and the whole block is behind the preview flag. */}
          {conversationsEnabled ? (
            <>
              <div data-mask="kpis">
                <div className="sec-h">
                  <h3>Sales Agent results</h3>
                  <span className="tag-next">Next</span>
                  <span className="muted" style={{ fontSize: 13 }}>Needs conversation data from the API</span>
                </div>
                <div className="kpis">
                  {([
                    ["Conversations", "last 14 days"],
                    ["Handled by agent", "of all conversations"],
                    ["Leads qualified", "last 14 days"],
                    ["Median first reply", "no comparison yet"],
                  ] as [string, string][]).map(([label, note]) => (
                    <div className="card kpi" key={label}>
                      <span className="lbl">{label}</span>
                      <span className="val">—</span>
                      <span className="delta">{note}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card" data-mask="chart">
                <div className="card-h">
                  <h2>Conversations per day</h2>
                  <span className="tag-next">Next</span>
                  <span className="sub">Last 14 days</span>
                </div>
                <div className="empty">
                  <div className="empty-mark"><Icon name="i-activity" /></div>
                  <b>No conversation history yet</b>
                  <p>This chart needs a conversation endpoint, which the API does not expose yet.</p>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="stack">{productCards}{planCard}</div>
      </div>
    </>
  );
}
