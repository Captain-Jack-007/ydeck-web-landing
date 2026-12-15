"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { Bone, HomeSkeleton, Loading } from "@/components/console/Skeleton";
import { AddSalesAgentButton } from "@/components/sales-operator/AddSalesAgent";
import * as creditsApi from "@/src/api/credits";
import * as activityApi from "@/src/api/sales-operator/activity";
import type { ActivityEvent } from "@/src/api/sales-operator/activity";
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
import { initials } from "@/src/lib/initials";
import { useAccount } from "@/src/providers/account-provider";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Home: the workspace's own page, not an agent's.
 *
 * Top to bottom: a greeting with "Add an agent", four counts the server
 * actually reports, then two columns. The left one is what needs a person
 * (the setup checklist until setup is done, then the attention list) and the
 * recent activity feed. The right one is the agents in this workspace and the
 * plan, with the Desktop app as one row of the plan.
 *
 * Every figure comes from an existing endpoint. Counts with no endpoint yet
 * (leads this week, handled by the agent) are left out rather than faked.
 */

function greetingFor(hour: number): MessageKey {
  if (hour < 12) return "home.greeting.morning";
  if (hour < 18) return "home.greeting.afternoon";
  return "home.greeting.evening";
}

/**
 * Member count for the members meter: null when unknown, and `loading` until
 * the server has answered, so the meter never shows 0 members on the way.
 */
function useMemberCount(workspaceId: string | null) {
  const [state, setState] = useState<{ workspaceId: string | null; count: number | null }>({ workspaceId: null, count: null });
  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    listWorkspaceMembers(workspaceId)
      .then((members) => { if (active) setState({ workspaceId, count: members.length }); })
      .catch(() => { if (active) setState({ workspaceId, count: null }); });
    return () => { active = false; };
  }, [workspaceId]);
  const current = state.workspaceId === workspaceId;
  return { count: current ? state.count : null, loading: Boolean(workspaceId) && !current };
}

/**
 * This period's credits for the credits meter, the same way: null when credits
 * are not charged yet or cannot be read, `loading` until the server answered.
 */
function useCreditsMeter(workspaceId: string | null) {
  const [state, setState] = useState<{ workspaceId: string | null; meter: { used: number; limit: number } | null }>({ workspaceId: null, meter: null });
  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    creditsApi.getCreditsOverview(workspaceId, controller.signal)
      .then((overview) => { if (!controller.signal.aborted) setState({ workspaceId, meter: creditsApi.creditsMeter(overview) }); })
      .catch(() => { if (!controller.signal.aborted) setState({ workspaceId, meter: null }); });
    return () => controller.abort();
  }, [workspaceId]);
  const current = state.workspaceId === workspaceId;
  return { meter: current ? state.meter : null, loading: Boolean(workspaceId) && !current };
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

const RECENT = 6;

/** The newest few events from the activity log, with a link to the full log. */
function RecentActivity({ workspaceId }: { workspaceId: string | null }) {
  const { t, tm, locale } = useI18n();
  const { user } = useAuth();
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);

  useEffect(() => {
    if (!workspaceId) { setEvents(null); return; }
    let active = true;
    activityApi.listActivity(workspaceId, { limit: RECENT })
      .then((response) => { if (active) setEvents(response.activity.slice(0, RECENT)); })
      .catch(() => { if (active) setEvents([]); });
    return () => { active = false; };
  }, [workspaceId]);

  const groups = events ? activityApi.groupByDay(events, new Date(), locale) : [];

  return (
    <div className="card">
      <div className="card-h">
        <h2>{t("home.activity.recent")}</h2>
        <div className="end">
          <Link className="link" href="/activity">{t("home.activity.all")} <Icon name="i-arrow" size={14} /></Link>
        </div>
      </div>
      {events === null ? (
        <Loading label={t("home.activity.recent")}>
          <ul className="sk-rows">
            {Array.from({ length: 4 }, (_, index) => (
              <li key={index}>
                <Bone w={40} h={10} />
                <Bone w={28} h={28} r={999} />
                <span className="sk-lines"><Bone w={`${70 - index * 8}%`} h={12} /></span>
              </li>
            ))}
          </ul>
        </Loading>
      ) : events.length === 0 ? (
        <div className="empty">
          <div className="empty-mark"><Icon name="i-activity" /></div>
          <b>{t("home.activity.empty.title")}</b>
          <p>{t("home.activity.empty.text")}</p>
        </div>
      ) : (
        <ul className="tl">
          {groups.map((group) => (
            <div key={group.day} style={{ display: "contents" }}>
              <li className="day">{tm(group.label)}</li>
              {group.events.map((event) => {
                const kind = activityApi.actorKind(event);
                const detail = activityApi.activityDetail(event);
                return (
                  <li className="ev" key={event.id}>
                    <time dateTime={event.at}>{activityApi.timeLabel(event.at)}</time>
                    {kind === "agent" ? (
                      <span className="who agent"><svg aria-hidden><use href="#yw" /></svg></span>
                    ) : kind === "person" ? (
                      <span className="who person">
                        {event.actorUserId === user?.id ? initials(user?.displayName) : <Icon name="i-user" size={15} />}
                      </span>
                    ) : (
                      <span className="who system"><Icon name="i-gear" size={15} /></span>
                    )}
                    <div className="tx">
                      {tm(activityApi.activityLabel(event))}
                      {detail ? <small>{detail}</small> : null}
                    </div>
                  </li>
                );
              })}
            </div>
          ))}
        </ul>
      )}
    </div>
  );
}

export function HomeView() {
  const { user } = useAuth();
  const { workspace, status: workspaceStatus } = useWorkspace();
  const { security, securityStatus } = useAccount();
  const { summary, status: billingStatus, summaryStatus } = useBilling();
  const { devices, status: devicesStatus } = useDevices();
  const { connections, status: channelsStatus, error: channelsError, instagramEnabled, overview, overviewStatus } = useSalesOperatorChannels();

  const { t, tn, tm, locale } = useI18n();
  const number = (value: number) => value.toLocaleString(INTL_LOCALE[locale]);

  const [greeting, setGreeting] = useState<MessageKey>("home.greeting.back");
  useEffect(() => { setGreeting(greetingFor(new Date().getHours())); }, []);

  const members = useMemberCount(workspace?.id ?? null);
  const credits = useCreditsMeter(workspace?.id ?? null);
  const memberCount = members.count;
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
    ...overviewAttentionItems(overview, { conversationsAvailable: true }),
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

  // Until the counts Home is built from are in, Home is a skeleton: a 0 or a
  // "Not paired" drawn before the server answered read as a real answer. An
  // error is settled too, and each card keeps its own way of saying so.
  const settled = (value: string) => value === "ready" || value === "error";
  const noWorkspace = settled(workspaceStatus) && !workspace;
  const loaded = noWorkspace || (
    settled(channelsStatus)
    && settled(summaryStatus)
    && devicesStatus !== "loading"
    && securityLoaded
    && !members.loading
    && !credits.loading
  );
  // The overview (waiting and total conversations) comes in on its own call.
  const overviewLoading = !noWorkspace && !settled(overviewStatus);

  const meters = resolveHomeMeters({ usage: summary?.usage ?? [], memberCount, connectedChannelCount: connectedChannels, credits: credits.meter });
  const firstName = user?.displayName?.trim().split(/\s+/)[0] ?? null;
  const olderPairings = grouped.pairingCount - grouped.computerCount;

  /* --- Right column: the agents, then the plan with the Desktop app --------- */

  const agentsCard = (
    <div className="card">
      <div className="card-h">
        <h2>{t("home.agents.title")}</h2>
        <div className="end">
          <Link className="link" href="/agents"><Icon name="i-plus" size={14} /> {t("nav.addAgent")}</Link>
        </div>
      </div>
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
          <div><dt>{t("home.agent.waiting")}</dt><dd>{overviewLoading ? <Bone className="sk-inline" w={24} h={14} /> : waiting ?? "—"}</dd></div>
        </dl>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn sm" href="/sales-operator">{t("nav.desktopOverview")}</Link>
          {waiting !== null && waiting > 0 ? (
            <Link className="btn sm" href="/sales-operator/conversations">{t("nav.conversations")}</Link>
          ) : (
            <Link className={connectedChannels ? "btn sm" : "btn primary sm"} href="/sales-operator/channels">
              {connectedChannels ? t("nav.channels") : t("home.connect")}
            </Link>
          )}
        </div>
      </div>
    </div>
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
      <div className="home-desk">
        <span className="prod-ic dk"><Icon name="i-desktop" /></span>
        <div className="home-desk__id">
          <b>YDeck Desktop</b>
          <span className="muted">
            {grouped.computerCount
              ? `${t("home.desktop.computers")}: ${number(grouped.computerCount)}`
              : t("home.desktop.notPaired")}
            {olderPairings > 0 ? ` · ${tn("home.desktop.older", olderPairings)}` : ""}
          </span>
        </div>
        <Link className="btn sm" href="/desktop-portal">{t("nav.desktopApp")}</Link>
      </div>
    </div>
  );

  /* --- Top: greeting, then four counts the server reports ------------------ */

  const greet = (
    <div className="hello">
      <div>
        <h1>{firstName ? t("home.greeting.named", { greeting: t(greeting), name: firstName }) : t(greeting)}</h1>
        <p>{tm(subtitle)}</p>
      </div>
      <div className="end">
        {setupComplete ? null : agentNotAdded ? <AddSalesAgentButton primary /> : (
          <Link className="btn primary" href="/sales-operator/channels">
            <Icon name="i-chan" /> {t("home.connect")}
          </Link>
        )}
        <Link className={setupComplete ? "btn primary" : "btn"} href="/agents">
          <Icon name="i-plus" /> {t("nav.addAgent")}
        </Link>
      </div>
    </div>
  );

  const repliesOn = connections.filter((channel) => isChannelConnected(channel.status) && channel.automatedRepliesEnabled).length;
  const stat = (value: number | null) => (value === null ? "—" : number(value));
  const pending = <Bone className="sk-inline" w={44} h={26} r={7} />;

  const stats = (
    <div className="kpis home-stats">
      <div className="card kpi">
        <span className="lbl">{t("home.stats.waiting")}</span>
        <span className="val tnum">{overviewLoading ? pending : stat(waiting)}</span>
        {overviewLoading ? <Bone w="60%" h={10} /> : waiting !== null && waiting > 0
          ? <Link className="delta link" href="/sales-operator/conversations">{t("home.stats.someWaiting")}</Link>
          : <span className="delta">{t("home.stats.allHandled")}</span>}
      </div>
      <div className="card kpi">
        <span className="lbl">{t("home.stats.conversations")}</span>
        <span className="val tnum">{overviewLoading ? pending : stat(overview?.conversationsTotal ?? null)}</span>
        <span className="delta">{t("home.stats.total")}</span>
      </div>
      <div className="card kpi">
        <span className="lbl">{t("home.stats.channels")}</span>
        <span className="val tnum">{channelsStatus === "ready" ? number(connectedChannels) : "—"}</span>
        <span className="delta">{t("home.stats.autoReplies", { count: number(repliesOn) })}</span>
      </div>
      <div className="card kpi">
        <span className="lbl">{t("home.stats.computers")}</span>
        <span className="val tnum">{devicesStatus === "loading" ? "—" : number(grouped.computerCount)}</span>
        <span className="delta">{t("home.stats.paired")}</span>
      </div>
    </div>
  );

  const critical = attention.some((item) => item.tone === "critical");

  const attentionCard = (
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
  );

  // Until setup is done the checklist is what needs a person; after that, the
  // attention list is.
  const needsYou = setupComplete ? attentionCard : (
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
  );

  if (!loaded) return <HomeSkeleton />;

  return (
    <>
      {greet}
      {stats}
      <div className="grid-main">
        <div className="stack">
          {needsYou}
          <RecentActivity workspaceId={workspace?.id ?? null} />
        </div>
        <div className="stack">
          {agentsCard}
          {planCard}
        </div>
      </div>
    </>
  );
}
