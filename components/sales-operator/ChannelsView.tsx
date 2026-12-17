"use client";

import { Icon } from "@/components/console/IconSprite";
import { SalesAgentNotAddedRow } from "@/components/sales-operator/AddSalesAgent";
import { SalesAgentRunNotice } from "@/components/sales-operator/SalesAgentRunNotice";
import { contactEmail } from "@/components/ydeck/constants";
import { isSalesAgentNotAdded } from "@/src/lib/agent-status";
import { ConfirmationDialog } from "@/components/account/ui";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SalesChannelConnection } from "@/src/api/sales-operator";
import type { MessageKey } from "@/src/i18n/keys";
import { formatDateTime } from "@/src/lib/format";
import { pendingInstagramCompletion, takeInstagramJustConnected } from "@/src/lib/instagram-oauth-completion";
import { INSTAGRAM_RETURN_PATH, isChannelConnected } from "@/src/lib/sales-operator-channels";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";

/**
 * Channels, ported from V.channels() and chCard() in
 * docs/redesign/ydeck-console.html.
 *
 * Same elements, nesting, class names and copy as the mock, with demo values
 * replaced by real channel state. Replaces ChannelsPage.
 */

const EXPIRY_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

type Health = "ok" | "paused" | "expiring" | "error" | "unknown";

/** The mock's chHealth(), reading a real connection. */
function channelHealth(channel: SalesChannelConnection, now: number): Health {
  // A disconnected channel is not paused: it has no Resume. It is normally
  // filtered out before it gets here; this keeps it from reading as paused.
  if (channel.status === "disconnected") return "unknown";
  if (channel.safeErrorCode) return "error";
  if (channel.status === "paused" || !channel.inboundIngestionEnabled) return "paused";
  if (!isChannelConnected(channel.status)) return "unknown";
  const expiresAt = channel.authorizationExpiresAt ? Date.parse(channel.authorizationExpiresAt) : NaN;
  if (Number.isFinite(expiresAt) && expiresAt - now < EXPIRY_WINDOW_MS) return "expiring";
  return "ok";
}

const STATUS: Record<Health, [tone: string, label: MessageKey]> = {
  ok: ["ok", "channels.health.ok"],
  paused: ["warn", "channels.health.paused"],
  expiring: ["warn", "channels.health.expiring"],
  error: ["crit", "channels.health.error"],
  unknown: ["idle", "channels.health.unknown"],
};

function ChannelCard({ channel, onDisconnected }: {
  channel: SalesChannelConnection;
  onDisconnected: (channel: { id: string; name: string }) => void;
}) {
  const {
    canManage, instagramEnabled, pendingAction, connectionActionError,
    testConnection, refreshAuthorization, pauseConnection, resumeConnection,
    setAutomatedReplies, disconnectConnection,
  } = useSalesOperatorChannels();
  const { t, locale } = useI18n();
  const when = (value?: string | null) => formatDateTime(value, locale);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [automationOpen, setAutomationOpen] = useState(false);

  const health = channelHealth(channel, Date.now());
  const [tone, label] = STATUS[health];
  const disabled = !canManage || !instagramEnabled || Boolean(pendingAction);
  const paused = health === "paused";
  const actionError = connectionActionError?.connectionId === channel.id ? connectionActionError : null;
  // Automated replies turned off on the server reads as a switch that will not move, so say why.
  const automationBlocked = actionError?.action === "automation" && actionError.error.code === "SALES_OPERATOR_FEATURE_DISABLED";
  const accountLabel = channel.username ? `@${channel.username}` : channel.accountName || t("channels.account");

  // The mock shows one inline alert for the state that needs an action.
  const alert = health === "expiring" ? {
    tone: "warn", icon: "i-clock",
    title: t("channels.alert.expiring.title", { date: when(channel.authorizationExpiresAt) }),
    body: t("channels.alert.expiring.text"),
    action: t("channels.action.refresh"),
    run: () => void refreshAuthorization(channel.id),
  } : health === "error" ? {
    tone: "crit", icon: "i-alert",
    title: channel.safeErrorMessage ?? t("channels.alert.error.title"),
    body: t("channels.alert.error.text"),
    action: t("channels.action.test"),
    run: () => void testConnection(channel.id),
  } : paused ? {
    tone: "warn", icon: "i-clock",
    title: t("channels.alert.paused.title"),
    body: t("channels.alert.paused.text"),
    action: t("channels.action.resume"),
    run: () => void resumeConnection(channel.id),
  } : null;

  return (
    <div className="card ch-card">
      <div className="ch-top">
        <span className="ch-av"><Icon name="i-ig" /></span>
        <div>
          <h3>{channel.accountName || channel.username || t("channels.account")}</h3>
          <small>{channel.username ? `@${channel.username}` : "Instagram"} · Instagram</small>
        </div>
        <div className="end"><span className={`pill ${tone}`}>{t(label)}</span></div>
      </div>

      <div className="facts">
        <div><span>{t("channels.fact.lastIn")}</span><b>{when(channel.lastInboundEventAt)}</b></div>
        <div><span>{t("channels.fact.connected")}</span><b>{when(channel.connectedAt)}</b></div>
        <div>
          <span>{t("channels.fact.authorization")}</span>
          <b>{channel.authorizationExpiresAt ? t("channels.fact.validUntil", { date: when(channel.authorizationExpiresAt) }) : t("channels.fact.noExpiry")}</b>
        </div>
        {/* Handoff is always on: the agent cannot be configured from the web
            yet, and the server's default is to hand over. */}
        <div><span>{t("channels.fact.handoff")}</span><b>{t("home.on")}</b></div>
      </div>

      {alert ? (
        <div className={`alert ${alert.tone}`} style={{ margin: 0 }}>
          <Icon name={alert.icon} />
          <div><b>{alert.title}</b><p>{alert.body}</p></div>
          <div className="end">
            <button className="btn primary sm" type="button" disabled={disabled} onClick={alert.run}>
              {alert.action}
            </button>
          </div>
        </div>
      ) : null}

      {actionError ? (
        <div className="alert crit" role="alert" style={{ margin: 0 }}>
          <Icon name="i-alert" />
          <div>
            <b>{t(automationBlocked ? "channels.auto.blocked.title" : "channels.actionError.title")}</b>
            <p>{t(automationBlocked ? "channels.auto.blocked.text" : "channels.actionError.text")}</p>
            <small className="muted">{t("channels.error.code")}: {actionError.error.code.toLowerCase()}</small>
          </div>
        </div>
      ) : null}

      <div className="ch-actions">
        <label className="auto">
          <span className="sw">
            <input
              type="checkbox"
              role="switch"
              checked={channel.automatedRepliesEnabled}
              disabled={disabled || paused}
              onChange={(event) => {
                // Enabling is confirmed; turning it off is immediate, because
                // stopping an agent from replying should never need a dialog.
                if (event.target.checked) setAutomationOpen(true);
                else void setAutomatedReplies(channel.id, false).catch(() => undefined);
              }}
            />
            <span />
          </span>
          <span>
            {t("channels.auto.title")}
            <small>{t(channel.automatedRepliesEnabled ? "channels.auto.on" : "channels.auto.off")}</small>
            {paused && !channel.automatedRepliesEnabled ? <small>{t("channels.auto.pausedHint")}</small> : null}
          </span>
        </label>
        <button className="btn sm" type="button" disabled={disabled} onClick={() => void testConnection(channel.id)}>{t("channels.action.test")}</button>
        <button className="btn sm" type="button" disabled={disabled} onClick={() => void refreshAuthorization(channel.id)}>{t("channels.action.refresh")}</button>
        <button
          className="btn sm"
          type="button"
          disabled={disabled}
          onClick={() => void (paused ? resumeConnection(channel.id) : pauseConnection(channel.id))}
        >
          {t(paused ? "channels.action.resume" : "channels.action.pause")}
        </button>
        <button className="btn sm danger" type="button" disabled={disabled} onClick={() => setDisconnectOpen(true)}>{t("channels.action.disconnect")}</button>
      </div>

      <ConfirmationDialog
        open={automationOpen}
        title={t("channels.automation.title")}
        description={t("channels.automation.text", { account: channel.accountName || channel.username || t("channels.account") })}
        confirmLabel={t("channels.automation.confirm")}
        confirmVariant="primary"
        loading={pendingAction === `${channel.id}:automation`}
        onCancel={() => setAutomationOpen(false)}
        onConfirm={() => { setAutomationOpen(false); void setAutomatedReplies(channel.id, true).catch(() => undefined); }}
      />

      <ConfirmationDialog
        open={disconnectOpen}
        title={t("channels.disconnect.title", { account: accountLabel })}
        description={t("channels.disconnect.text")}
        confirmLabel={t("channels.action.disconnect")}
        loading={pendingAction === `${channel.id}:disconnect`}
        onCancel={() => setDisconnectOpen(false)}
        onConfirm={() => {
          setDisconnectOpen(false);
          // A failure is already shown by the provider's error state.
          void disconnectConnection(channel.id)
            .then(() => onDisconnected({ id: channel.id, name: accountLabel }))
            .catch(() => undefined);
        }}
      />
    </div>
  );
}

const COMING_SOON: [string, string, string][] = [
  ["Telegram", "#229ED9", "i-tg"],
  ["WhatsApp", "#25D366", "i-wa"],
  ["Messenger", "#0866FF", "i-ms"],
];

export function ChannelsView() {
  const { t, tn } = useI18n();
  const { workspace } = useWorkspace();
  const {
    status, connections, error, canManage, instagramEnabled, pendingAction,
    refreshChannels, beginInstagramConnection,
  } = useSalesOperatorChannels();

  // An approval that came back from Instagram but was never confirmed. It is
  // read after mount because it lives in this tab's session storage.
  const [pendingApproval, setPendingApproval] = useState(false);
  useEffect(() => {
    setPendingApproval(Boolean(workspace?.id && pendingInstagramCompletion(workspace.id)));
  }, [workspace?.id, connections]);
  // Set once by the Instagram return page right after a connection, so this
  // page can say so. Read once, then removed.
  const [justConnected, setJustConnected] = useState(false);
  useEffect(() => {
    if (workspace?.id && takeInstagramJustConnected(workspace.id)) setJustConnected(true);
  }, [workspace?.id]);
  // Said once after a disconnect, so the card's disappearance reads as done.
  // Shown only while the channel is really gone from the list.
  const [disconnected, setDisconnected] = useState<{ id: string; name: string } | null>(null);
  useEffect(() => { setDisconnected(null); }, [workspace?.id]);
  const showDisconnected = disconnected && !connections.some((channel) => channel.id === disconnected.id) ? disconnected : null;
  const hasConnectedInstagram = connections.some(
    (channel) => channel.provider === "instagram" && isChannelConnected(channel.status),
  );

  const gated = !instagramEnabled;
  const member = !canManage;
  const reason = gated ? t("channels.reason.gated") : member ? t("channels.reason.member") : "";

  const soon = (
    <>
      <div className="sec-h"><h3>{t("channels.soon.title")}</h3></div>
      <div className="soon-grid">
        {COMING_SOON.map(([name, colour, icon]) => (
          <div className="soon" key={name}>
            <span className="s-ic" style={{ background: colour }}><Icon name={icon} /></span>
            <div><b>{name}</b>{t("channels.soon.note")}</div>
          </div>
        ))}
      </div>
    </>
  );

  const head = (
    <div className="page-h">
      <div>
        <h2>{t("channels.title")}</h2>
        <p>{t("channels.subtitle", { workspace: workspace?.name ?? t("channels.thisWorkspace") })}</p>
      </div>
      <div className="end">
        <button className="btn" type="button" disabled={Boolean(pendingAction)} onClick={() => void refreshChannels()}>
          <Icon name="i-refresh" /> {t("channels.refresh")}
        </button>
        <button
          className="btn primary"
          type="button"
          disabled={Boolean(reason) || Boolean(pendingAction)}
          title={reason || undefined}
          onClick={() => void beginInstagramConnection()}
        >
          <Icon name="i-ig" /> {t("channels.connectInstagram")}
        </button>
      </div>
    </div>
  );

  const alerts = (
    <>
      <SalesAgentRunNotice hasChannel={connections.some((channel) => isChannelConnected(channel.status))} />
      {showDisconnected ? (
        <div className="alert info" role="status">
          <Icon name="i-check" />
          <div>
            <b>{t("channels.disconnected.title", { account: showDisconnected.name })}</b>
            <p>{t("channels.disconnected.text")}</p>
          </div>
        </div>
      ) : null}
      {justConnected && hasConnectedInstagram ? (
        <div className="alert info" role="status">
          <Icon name="i-check" />
          <div>
            <b>{t("channels.connected.title")}</b>
            <p>{t("channels.connected.text")}</p>
          </div>
        </div>
      ) : null}
      {pendingApproval && !hasConnectedInstagram && !gated && !member ? (
        <div className="alert warn" role="status">
          <Icon name="i-info" />
          <div>
            <b>{t("channels.pending.title")}</b>
            <p>{t("channels.pending.text")}</p>
            <Link className="btn primary" href={INSTAGRAM_RETURN_PATH} style={{ marginTop: 10 }}>
              <Icon name="i-ig" /> {t("channels.pending.action")}
            </Link>
          </div>
        </div>
      ) : null}
      {gated ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>{t("channels.gated.title")}</b>
            <p>{t("channels.gated.text")}</p>
            <a className="link" href={`mailto:${contactEmail}?subject=${encodeURIComponent("Instagram access")}`}>{t("channels.gated.action")}</a>
          </div>
        </div>
      ) : null}
      {member ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>{t("channels.member.title")}</b>
            <p>{t("channels.member.text")}</p>
          </div>
        </div>
      ) : null}
    </>
  );

  // Not a fault: this workspace has no Sales Agent yet, so there are no
  // channels to load. Offer the way to add it instead of a Cloud error.
  if (status === "error" && isSalesAgentNotAdded(error?.code)) {
    return (
      <>
        {head}
        <SalesAgentNotAddedRow />
      </>
    );
  }

  // Cloud is unreachable and we have nothing cached: say so and change nothing.
  if (status === "error" && connections.length === 0) {
    return (
      <>
        {head}
        <div className="card">
          <div className="empty">
            <div className="empty-mark"><Icon name="i-alert" /></div>
            <b>{t("channels.error.title")}</b>
            <p>{t("channels.error.text")}</p>
            <button className="btn primary" type="button" onClick={() => void refreshChannels()}>{t("common.tryAgain")}</button>
            {error?.requestId ? (
              <details className="err-d">
                <summary>{t("channels.error.details")}</summary>
                <dl>
                  <dt>{t("channels.error.requestId")}</dt><dd>{error.requestId}</dd>
                  <dt>{t("channels.error.code")}</dt><dd>{error.code.toLowerCase()}</dd>
                </dl>
              </details>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  // The mock shows one "Instagram" section because that is its only provider.
  // The API can return Facebook and Telegram connections, and filing those
  // under an Instagram heading would mislabel them.
  const instagramConnections = connections.filter((channel) => channel.provider === "instagram");
  const facebookConnections = connections.filter((channel) => channel.provider === "facebook");
  const telegramConnections = connections.filter((channel) => channel.provider === "telegram");
  const otherConnections = connections.filter(
    (channel) => !["instagram", "facebook", "telegram"].includes(channel.provider),
  );

  const group = (title: string, items: SalesChannelConnection[]) => (items.length ? (
    <div key={title}>
      <div className="sec-h">
        <h3>{title}</h3>
        <span className="muted" style={{ fontSize: 13 }}>
          {tn("channels.group.count", items.length)}
        </span>
      </div>
      <div className="stack">
        {items.map((channel) => <ChannelCard key={channel.id} channel={channel} onDisconnected={setDisconnected} />)}
      </div>
    </div>
  ) : null);

  // Until the first answer, the list is a skeleton: "No channels connected"
  // drawn on the way read as a real answer.
  const list = (status === "idle" || status === "loading") && connections.length === 0 ? (
    <Loading label={t("integrations.channels.loading")}>
      <CardSkeleton rows={2} avatar heading={false} />
    </Loading>
  ) : connections.length ? (
    <>
      {group("Instagram", instagramConnections)}
      {group(t("channels.group.messenger"), facebookConnections)}
      {group("Telegram", telegramConnections)}
      {group(t("channels.group.other"), otherConnections)}
    </>
  ) : (
    <div className="card">
      <div className="empty">
        <div className="empty-mark"><Icon name="i-chan" /></div>
        <b>{t("channels.empty.title")}</b>
        <p>{t("channels.empty.text")}</p>
        <button
          className="btn primary"
          type="button"
          disabled={Boolean(reason)}
          title={reason || undefined}
          onClick={() => void beginInstagramConnection()}
        >
          <Icon name="i-ig" /> {t("channels.connectInstagram")}
        </button>
        {reason ? <small className="muted" style={{ marginTop: 6 }}>{reason}.</small> : null}
      </div>
    </div>
  );

  return (
    <>
      {head}
      {alerts}
      {list}
      {soon}
      {pendingAction ? (
        <p className="muted" role="status" aria-live="polite" style={{ marginTop: 12, fontSize: 13 }}>
          {t("channels.updating")}
        </p>
      ) : null}
    </>
  );
}
