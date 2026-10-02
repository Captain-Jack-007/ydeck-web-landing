"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, ArrowRight, Check, Monitor, Plug, TriangleAlert, Info } from "lucide-react";
import { Card, CardHeader, StatusPill } from "@/components/ui";
import { Logo } from "@/components/ui/Logo";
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
import { resolveAttentionItems } from "@/src/lib/workspace-attention";
import { useAccount } from "@/src/providers/account-provider";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useDevices } from "@/src/providers/device-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Member count for the "Invite a teammate" step.
 *
 * There is no members provider, and the count must come from the same endpoint
 * the Members page reads rather than being inferred from billing seats — a seat
 * allowance is not a headcount. null means unknown, which keeps the step
 * pending instead of guessing.
 */
function useMemberCount(workspaceId: string | null) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!workspaceId) {
      setCount(null);
      return;
    }
    let active = true;
    listWorkspaceMembers(workspaceId)
      .then((members) => { if (active) setCount(members.length); })
      .catch(() => { if (active) setCount(null); });
    return () => { active = false; };
  }, [workspaceId]);

  return count;
}

export function HomeView() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const { security, securityStatus } = useAccount();
  const { summary, status: billingStatus } = useBilling();
  const { devices, status: devicesStatus } = useDevices();
  const { connections, status: channelsStatus, error: channelsError, instagramEnabled } = useSalesOperatorChannels();

  const [greeting, setGreeting] = useState("Welcome back");
  useEffect(() => { setGreeting(greetingFor(new Date().getHours())); }, []);

  const memberCount = useMemberCount(workspace?.id ?? null);
  const grouped = groupDevices(devices);
  const desktop = getDesktopConnectionSummary(devices, devicesStatus);
  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled });
  const connectedChannels = connections.filter((channel) => isChannelConnected(channel.status)).length;

  // Security summary is authoritative; the session user record is the fallback
  // so a slow /security call does not make a verified email look unverified for
  // longer than it has to.
  const securityLoaded = securityStatus === "ready" || securityStatus === "error";
  const emailVerified = security?.emailVerified ?? (securityLoaded ? user?.emailVerified ?? null : null);
  const methods = security?.authenticationMethods ?? user?.authenticationMethods ?? null;
  const passwordConfigured = security?.passwordConfigured
    ?? (methods ? methods.includes("email_password") : null);

  const steps = resolveChecklist({
    computerCount: grouped.computerCount,
    emailVerified,
    passwordConfigured,
    connectedChannelCount: connectedChannels,
    memberCount,
  });
  const doneCount = steps.filter((step) => step.done).length;
  const setupComplete = doneCount === steps.length;

  // While the checklist is on screen, unstarted setup work belongs to it alone.
  const faults = resolveAttentionItems({
    channels: connections, channelsStatus, channelsError, desktop, instagramEnabled, now: Date.now(),
  }).filter((item) => (setupComplete ? true : item.kind === "fault"));

  const ready = channelsStatus === "ready" && devicesStatus !== "loading" && securityLoaded;
  const subtitle = resolveHomeSubtitle({
    workspaceName: workspace?.name ?? null,
    setupComplete,
    connectedChannelCount: connectedChannels,
    ready,
    faultCount: faults.filter((item) => item.kind === "fault").length,
  });

  const meters = resolveHomeMeters({ usage: summary?.usage ?? [], memberCount, connectedChannelCount: connectedChannels });

  // Everything in the mock's left column for a fully set-up workspace — the
  // waiting-conversation list, agent results, the per-day chart — needs
  // conversation data the API does not expose, so with setup finished and no
  // faults there is genuinely nothing to put there. Rather than leave half the
  // page blank, the product cards spread across the full width.
  const showChecklist = !setupComplete;
  const showActivity = connectedChannels === 0;
  const hasLeftColumn = faults.length > 0 || showChecklist || showActivity;
  const olderPairings = grouped.pairingCount - grouped.computerCount;
  const firstName = user?.displayName?.trim().split(/\s+/)[0] ?? null;

  return (
    <>
      <header className="hm-hello">
        <div>
          <h2>{firstName ? `${greeting}, ${firstName}` : greeting}</h2>
          <p>{subtitle}</p>
        </div>
        {connectedChannels === 0 ? (
          <div className="hm-hello__end">
            <Link className="ui-btn ui-btn--primary" href="/sales-operator/channels">
              <Plug aria-hidden size={16} /> Connect a channel
            </Link>
          </div>
        ) : null}
      </header>

      <div className={hasLeftColumn ? "hm-main" : "hm-main hm-main--wide"}>
        {hasLeftColumn ? (
        <div className="hm-stack">
          {faults.length > 0 ? (
            <Card>
              <CardHeader
                title="Needs attention"
                end={<StatusPill tone="crit">{faults.length} item{faults.length > 1 ? "s" : ""}</StatusPill>}
              />
              <ul className="hm-attn">
                {faults.map((item) => (
                  <li key={item.id}>
                    <span className={`hm-attn__ic hm-attn__ic--${item.tone === "warning" ? "warn" : "info"}`} aria-hidden>
                      {item.tone === "warning" ? <TriangleAlert size={16} /> : <Info size={16} />}
                    </span>
                    <div>
                      <b>{item.title}</b>
                      <p>{item.description}</p>
                    </div>
                    <Link className="ui-btn ui-btn--secondary ui-btn--sm" href={item.href}>{item.actionLabel}</Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {showChecklist ? (
            <Card>
              <CardHeader
                title="Get your workspace ready"
                end={<span className="ui-mono hm-count">{doneCount} of {steps.length} done</span>}
              />
              <div className="hm-progress-row">
                <div
                  className="hm-meter"
                  role="progressbar"
                  aria-valuenow={doneCount}
                  aria-valuemin={0}
                  aria-valuemax={steps.length}
                  aria-label="Setup progress"
                >
                  <i style={{ width: `${(doneCount / steps.length) * 100}%` }} />
                </div>
              </div>
              <ul className="hm-check">
                {steps.map((step) => (
                  <li key={step.id} data-done={step.done}>
                    <span className="hm-check__box" aria-hidden>{step.done ? <Check size={14} /> : null}</span>
                    <div>
                      <b>{step.title}</b>
                      <p>{step.text}</p>
                    </div>
                    {step.done ? null : (
                      <Link className="ui-btn ui-btn--secondary ui-btn--sm" href={step.href}>{step.action}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {/* No activity endpoint exists. With a channel connected there is
              nothing honest to show, so the card is omitted rather than left
              permanently empty. */}
          {showActivity ? (
            <Card>
              <CardHeader title="Agent activity" />
              <div className="hm-empty">
                <span className="hm-empty__mark" aria-hidden><Activity size={22} /></span>
                <b>Nothing to supervise yet</b>
                <p>Once Sales Agent is answering on a channel, every reply, escalation and handoff appears here.</p>
                <Link className="ui-btn ui-btn--primary" href="/sales-operator/channels">Connect a channel</Link>
              </div>
            </Card>
          ) : null}
        </div>
        ) : null}

        <div className="hm-stack">
          <Card>
            <div className="hm-prod">
              <div className="hm-prod__top">
                <span className="hm-prod__ic"><Logo size={24} variant="symbol" invert /></span>
                <div>
                  <b>Sales Agent</b>
                  <small>Customer conversations on connected channels</small>
                </div>
                <StatusPill tone={agent.tone}>{agent.label}</StatusPill>
              </div>
              <dl>
                <div><dt>Channels</dt><dd className="ui-tnum">{connectedChannels}</dd></div>
                <div><dt>Auto-replies</dt><dd>{resolveAutoReplies(connections)}</dd></div>
                <div><dt>Waiting</dt><dd>—</dd></div>
              </dl>
              <div className="hm-prod__act">
                <Link
                  className={`ui-btn ui-btn--sm ${connectedChannels === 0 ? "ui-btn--primary" : "ui-btn--secondary"}`}
                  href="/sales-operator/channels"
                >
                  {connectedChannels === 0 ? "Connect a channel" : "Channels"}
                </Link>
              </div>
            </div>
          </Card>

          <Card>
            <div className="hm-prod">
              <div className="hm-prod__top">
                <span className="hm-prod__ic hm-prod__ic--ink"><Monitor size={20} /></span>
                <div>
                  <b>YDeck Desktop</b>
                  <small>Documents into editable presentations</small>
                </div>
                <StatusPill tone={grouped.computerCount > 0 ? "ok" : "idle"}>
                  {grouped.computerCount > 0 ? "Connected" : "Not paired"}
                </StatusPill>
              </div>
              <dl>
                <div><dt>Computers</dt><dd className="ui-tnum">{grouped.computerCount}</dd></div>
                <div><dt>Pairings</dt><dd className="ui-tnum">{grouped.pairingCount}</dd></div>
                <div>
                  <dt>Slides</dt>
                  <dd className="ui-tnum">
                    {meters[0].used.toLocaleString("en-US")}
                    {meters[0].limit ? <span> / {meters[0].limit.toLocaleString("en-US")}</span> : null}
                  </dd>
                </div>
              </dl>
              {olderPairings > 0 ? (
                <p className="hm-prod__note">
                  {olderPairings} older pairing{olderPairings > 1 ? "s" : ""} for the same computer can be tidied up.
                </p>
              ) : null}
              <div className="hm-prod__act">
                <Link className="ui-btn ui-btn--secondary ui-btn--sm" href="/settings/devices">Devices</Link>
                <Link className="ui-btn ui-btn--ghost ui-btn--sm" href="/desktop-portal">Desktop overview</Link>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Plan and usage"
              end={<Link className="ui-link" href="/settings/billing">Billing <ArrowRight aria-hidden size={14} /></Link>}
            />
            <div className="hm-usage">
              <div className="hm-usage__plan">
                <b>{resolvePlanName(summary, billingStatus)}</b>
                <span>{resolvePlanRenewal(summary)}</span>
              </div>
              {meters.map((meter) => {
                const pct = meter.limit ? Math.min(100, (meter.used / meter.limit) * 100) : 0;
                return (
                  <div className="hm-usage__row" key={meter.id}>
                    <div className="hm-usage__l">
                      <span>{meter.label}</span>
                      <span>
                        {meter.limit
                          ? `${meter.used.toLocaleString("en-US")} / ${meter.limit.toLocaleString("en-US")}`
                          : meter.zeroLabel ?? "—"}
                      </span>
                    </div>
                    <div
                      className={`hm-meter${pct >= 90 ? " hm-meter--warn" : ""}`}
                      role="meter"
                      aria-valuenow={meter.used}
                      aria-valuemax={meter.limit ?? undefined}
                      aria-label={meter.label}
                    >
                      <i style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
