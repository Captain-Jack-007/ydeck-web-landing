"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { AddSalesAgentButton } from "@/components/sales-operator/AddSalesAgent";
import { useFeature } from "@/src/providers/features-provider";
import { listWorkspaceMembers } from "@/src/api/workspace";
import { groupDevices, isSalesAgentNotAdded, resolveAgentStatus } from "@/src/lib/agent-status";
import { getDesktopConnectionSummary } from "@/src/lib/desktop-portal";
import {
  isSetupComplete,
  resolveAutoReplies,
  resolveChecklist,
  resolveHomeMeters,
  resolveHomeSubtitle,
  resolvePlanName,
  resolvePlanRenewal,
  setupProgress,
} from "@/src/lib/home-model";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";
import { overviewAttentionItems } from "@/src/lib/sales-operator-overview";
import { workspaceDisplayName } from "@/src/lib/workspace-name";
import { resolveAttentionItems } from "@/src/lib/workspace-attention";
import type { MessageKey } from "@/src/i18n/keys";
import { INTL_LOCALE } from "@/src/i18n/locales";
import { useAccount } from "@/src/providers/account-provider";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";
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

function greetingFor(hour: number): MessageKey {
  if (hour < 12) return "home.greeting.morning";
  if (hour < 18) return "home.greeting.afternoon";
  return "home.greeting.evening";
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
  const { locale } = useI18n();
  const number = (value: number) => value.toLocaleString(INTL_LOCALE[locale]);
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
        <span>{number(used)} / {number(limit)}</span>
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

  const { t, tn, tm, locale } = useI18n();
  const number = (value: number) => value.toLocaleString(INTL_LOCALE[locale]);

  const [greeting, setGreeting] = useState<MessageKey>("home.greeting.back");
  useEffect(() => { setGreeting(greetingFor(new Date().getHours())); }, []);

  const memberCount = useMemberCount(workspace?.id ?? null);
  const grouped = groupDevices(devices);
  const desktop = getDesktopConnectionSummary(devices, devicesStatus);
  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled, errorCode: channelsError?.code });
  const connectedChannels = connections.filter((channel) => isChannelConnected(channel.status)).length;

  const securityLoaded = securityStatus === "ready" || securityStatus === "error";
  const emailVerified = security?.emailVerified ?? (securityLoaded ? user?.emailVerified ?? null : null);
  const methods = security?.authenticationMethods ?? user?.authenticationMethods ?? null;
  const passwordConfigured = security?.passwordConfigured ?? (methods ? methods.includes("email_password") : null);

  const autoReplies = resolveAutoReplies(connections);
  // Setup is what a web user can finish here: a verified email, a channel and
  // replies turned on. The Desktop app and teammates live on their own cards.
  const steps = resolveChecklist({
    emailVerified,
    passwordConfigured,
    connectedChannelCount: connectedChannels,
    automatedReplies: autoReplies,
    authenticationMethods: methods,
  });
  const { done, total } = setupProgress(steps);
  const setupComplete = isSetupComplete(steps);
  const agentNotAdded = channelsStatus === "error" && isSalesAgentNotAdded(channelsError?.code);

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
            <div className="prod-id">
              <div className="prod-name"><b>Sales Agent</b><span className={`pill ${agent.tone}`}>{t(agent.label)}</span></div>
              <p>{t("home.agent.text")}</p>
            </div>
          </div>
          <dl>
            <div><dt>{t("home.agent.channels")}</dt><dd>{connectedChannels}</dd></div>
            <div><dt>{t("home.agent.autoReplies")}</dt><dd>{autoReplies ? t(autoReplies === "on" ? "home.on" : "home.off") : "—"}</dd></div>
            <div><dt>{t("home.agent.waiting")}</dt><dd>{waiting ?? "—"}</dd></div>
          </dl>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className={connectedChannels ? "btn sm" : "btn primary sm"} href="/sales-operator/channels">
              {connectedChannels ? t("nav.channels") : t("home.connect")}
            </Link>
            {conversationsEnabled && waiting !== null && waiting > 0 ? (
              <Link className="btn sm" href="/sales-operator/conversations">{t("nav.conversations")}</Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="prod">
          <div className="prod-top">
            <span className="prod-ic dk"><Icon name="i-desktop" /></span>
            <div className="prod-id">
              <div className="prod-name">
                <b>YDeck Desktop</b>
                <span className={`pill ${grouped.computerCount ? "ok" : "idle"}`}>
                  {t(grouped.computerCount ? "home.desktop.connected" : "home.desktop.notPaired")}
                </span>
              </div>
              <p>{t("home.desktop.text")}</p>
            </div>
          </div>
          <dl>
            <div><dt>{t("home.desktop.computers")}</dt><dd>{grouped.computerCount}</dd></div>
            <div><dt>{t("home.desktop.pairings")}</dt><dd>{grouped.pairingCount}</dd></div>
            <div>
              <dt>{t("home.desktop.slides")}</dt>
              <dd className="tnum">
                {number(slides?.used ?? 0)}
                {slides?.limit
                  ? <span className="muted" style={{ fontWeight: 500, fontSize: 12.5 }}> / {number(slides.limit)}</span>
                  : null}
              </dd>
            </div>
          </dl>
          {olderPairings > 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {tn("home.desktop.older", olderPairings)}
            </p>
          ) : null}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link className="btn sm" href="/settings/devices">{t("home.desktop.devices")}</Link>
            <Link className="btn sm" href="/desktop-portal">{t("home.desktop.overview")}</Link>
          </div>
        </div>
      </div>
    </>
  );

  const planCard = (
    <div className="card">
      <div className="card-h">
        <h2>{t("home.plan.title")}</h2>
        <div className="end">
          <Link className="link" href="/settings/billing">{t("home.plan.billing")} <Icon name="i-arrow" size={14} /></Link>
        </div>
      </div>
      <div className="card-b usage">
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <b style={{ fontSize: 18 }}>{tm(resolvePlanName(summary, billingStatus))}</b>
          <span className="muted" style={{ fontSize: 13 }}>{tm(resolvePlanRenewal(summary, locale))}</span>
        </div>
        {meters.map((meter) => (
          <Meter key={meter.id} label={t(meter.label)} used={meter.used} limit={meter.limit} zero={meter.zeroLabel ? t(meter.zeroLabel) : undefined} />
        ))}
      </div>
    </div>
  );

  const greet = (
    <div className="hello">
      <div>
        <h1>{firstName ? t("home.greeting.named", { greeting: t(greeting), name: firstName }) : t(greeting)}</h1>
        <p>{tm(subtitle)}</p>
      </div>
      {!setupComplete ? (
        <div className="end">
          {agentNotAdded ? <AddSalesAgentButton primary /> : (
            <Link className="btn primary" href="/sales-operator/channels">
              <Icon name="i-chan" /> {t("home.connect")}
            </Link>
          )}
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
                <h2>{t("home.setup.title")}</h2>
                <div className="end">
                  <span className="mono muted" style={{ fontSize: 12.5 }}>{t("home.setup.done", { done, total })}</span>
                </div>
              </div>
              <div className="card-b" style={{ paddingBottom: 4 }}>
                <div className="progress">
                  <div
                    className="meter"
                    role="progressbar"
                    aria-valuenow={done}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-label={t("home.setup.progress")}
                  >
                    <i style={{ width: `${total ? (done / total) * 100 : 100}%` }} />
                  </div>
                </div>
              </div>
              <ul className="checklist">
                {steps.map((step) => (
                  <li key={step.id} className={step.done ? "done" : ""}>
                    <span className="ck">{step.done ? <Icon name="i-check" size={14} /> : null}</span>
                    <div>
                      <b>{t(step.title)}</b>
                      {step.optional ? <span className="pill idle" style={{ marginLeft: 8 }}>{t("home.setup.optional")}</span> : null}
                      <p>{tm(step.text)}</p>
                    </div>
                    {step.done ? null : <Link className="btn sm" href={step.href}>{t(step.action)}</Link>}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <div className="card-h"><h2>{t("home.activity.title")}</h2></div>
              <div className="empty">
                <div className="empty-mark"><Icon name="i-activity" /></div>
                <b>{t("home.activity.empty.title")}</b>
                <p>{t("home.activity.empty.text")}</p>
                <Link className="btn primary" href="/sales-operator/channels">{t("home.connect")}</Link>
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
              <h2>{t("home.attention.title")}</h2>
              <div className="end">
                {attention.length
                  ? (
                    <span className={`pill ${critical ? "crit" : "warn"}`}>
                      {tn("home.attention.count", attention.length)}
                    </span>
                  )
                  : <span className="pill ok">{t("home.attention.clear")}</span>}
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
                      <b>{tm(item.title)}</b>
                      <p>{tm(item.description)}</p>
                    </div>
                    {item.href ? <Link className="btn sm" href={item.href}>{t(item.actionLabel)}</Link> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">
                <div className="empty-mark"><Icon name="i-check" /></div>
                <b>{t("home.attention.empty.title")}</b>
                <p>{t("home.attention.empty.text")}</p>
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
                  <h3>{t("home.results.title")}</h3>
                  <span className="tag-next">{t("home.next")}</span>
                  <span className="muted" style={{ fontSize: 13 }}>{t("home.results.note")}</span>
                </div>
                <div className="kpis">
                  {([
                    ["home.kpi.conversations", "home.kpi.last14"],
                    ["home.kpi.handled", "home.kpi.ofAll"],
                    ["home.kpi.qualified", "home.kpi.last14"],
                    ["home.kpi.firstReply", "home.kpi.noComparison"],
                  ] as [MessageKey, MessageKey][]).map(([label, note]) => (
                    <div className="card kpi" key={label}>
                      <span className="lbl">{t(label)}</span>
                      <span className="val">—</span>
                      <span className="delta">{t(note)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card" data-mask="chart">
                <div className="card-h">
                  <h2>{t("home.chart.title")}</h2>
                  <span className="tag-next">{t("home.next")}</span>
                  <span className="sub">{t("home.chart.sub")}</span>
                </div>
                <div className="empty">
                  <div className="empty-mark"><Icon name="i-activity" /></div>
                  <b>{t("home.chart.empty.title")}</b>
                  <p>{t("home.chart.empty.text")}</p>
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
