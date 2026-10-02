"use client";

import { Icon } from "@/components/console/IconSprite";
import { ConfirmationDialog } from "@/components/account/ui";
import { useState } from "react";
import type { SalesChannelConnection } from "@/src/api/sales-operator";
import { formatDateTime } from "@/src/lib/format";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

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
  if (channel.safeErrorCode) return "error";
  if (channel.status === "paused" || !channel.inboundIngestionEnabled) return "paused";
  if (!isChannelConnected(channel.status)) return "unknown";
  const expiresAt = channel.authorizationExpiresAt ? Date.parse(channel.authorizationExpiresAt) : NaN;
  if (Number.isFinite(expiresAt) && expiresAt - now < EXPIRY_WINDOW_MS) return "expiring";
  return "ok";
}

const STATUS: Record<Health, [tone: string, label: string]> = {
  ok: ["ok", "Connected"],
  paused: ["warn", "Paused"],
  expiring: ["warn", "Authorization expiring"],
  error: ["crit", "Not receiving messages"],
  unknown: ["idle", "Unknown"],
};

function ChannelCard({ channel }: { channel: SalesChannelConnection }) {
  const {
    canManage, instagramEnabled, pendingAction,
    testConnection, refreshAuthorization, pauseConnection, resumeConnection,
    setAutomatedReplies, disconnectConnection,
  } = useSalesOperatorChannels();
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [automationOpen, setAutomationOpen] = useState(false);

  const health = channelHealth(channel, Date.now());
  const [tone, label] = STATUS[health];
  const disabled = !canManage || !instagramEnabled || Boolean(pendingAction);
  const paused = health === "paused";

  // The mock shows one inline alert for the state that needs an action.
  const alert = health === "expiring" ? {
    tone: "warn", icon: "i-clock",
    title: `Authorization expires ${formatDateTime(channel.authorizationExpiresAt)}`,
    body: "Refresh it to keep messages flowing. It takes one click and a Meta sign-in.",
    action: "Refresh authorization",
    run: () => void refreshAuthorization(channel.id),
  } : health === "error" ? {
    tone: "crit", icon: "i-alert",
    title: channel.safeErrorMessage ?? "Messages stopped arriving",
    body: "Meta returned an error for this account. Test the connection; if it fails, refresh authorization.",
    action: "Test connection",
    run: () => void testConnection(channel.id),
  } : paused ? {
    tone: "warn", icon: "i-clock",
    title: "Channel paused",
    body: "New messages are kept for your team. Sales Agent won't reply until you resume.",
    action: "Resume",
    run: () => void resumeConnection(channel.id),
  } : null;

  return (
    <div className="card ch-card">
      <div className="ch-top">
        <span className="ch-av"><Icon name="i-ig" /></span>
        <div>
          <h3>{channel.accountName || channel.username || "Instagram account"}</h3>
          <small>{channel.username ? `@${channel.username}` : "Instagram"} · Instagram</small>
        </div>
        <div className="end"><span className={`pill ${tone}`}>{label}</span></div>
      </div>

      <div className="facts">
        <div><span>Last message in</span><b>{formatDateTime(channel.lastInboundEventAt)}</b></div>
        <div><span>Connected</span><b>{formatDateTime(channel.connectedAt)}</b></div>
        <div>
          <span>Authorization</span>
          <b>{channel.authorizationExpiresAt ? `Valid until ${formatDateTime(channel.authorizationExpiresAt)}` : "No expiry reported"}</b>
        </div>
        {/* Handoff is always on: the agent cannot be configured from the web
            yet, and the server's default is to hand over. */}
        <div><span>Handoff to people</span><b>On</b></div>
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
                else void setAutomatedReplies(channel.id, false);
              }}
            />
            <span />
          </span>
          <span>
            Automated replies
            <small>
              {channel.automatedRepliesEnabled
                ? "Agent sends approved answers without review"
                : "Agent drafts; your team sends"}
            </small>
          </span>
        </label>
        <button className="btn sm" type="button" disabled={disabled} onClick={() => void testConnection(channel.id)}>Test connection</button>
        <button className="btn sm" type="button" disabled={disabled} onClick={() => void refreshAuthorization(channel.id)}>Refresh authorization</button>
        <button
          className="btn sm"
          type="button"
          disabled={disabled}
          onClick={() => void (paused ? resumeConnection(channel.id) : pauseConnection(channel.id))}
        >
          {paused ? "Resume" : "Pause"}
        </button>
        <button className="btn sm danger" type="button" disabled={disabled} onClick={() => setDisconnectOpen(true)}>Disconnect</button>
      </div>

      <ConfirmationDialog
        open={automationOpen}
        title="Enable automated replies?"
        description={`Sales Agent may send autonomous replies through ${channel.accountName}. Cloud readiness and approved knowledge requirements still apply.`}
        confirmLabel="Enable automated replies"
        confirmVariant="primary"
        loading={pendingAction === `${channel.id}:automation`}
        onCancel={() => setAutomationOpen(false)}
        onConfirm={() => { setAutomationOpen(false); void setAutomatedReplies(channel.id, true); }}
      />

      <ConfirmationDialog
        open={disconnectOpen}
        title="Disconnect this channel?"
        description="Sales Agent will stop using this account and Cloud will revoke or invalidate provider authorization according to policy. CRM customers, leads, conversations, messages, and audit history are not deleted."
        confirmLabel="Disconnect"
        loading={pendingAction === `${channel.id}:disconnect`}
        onCancel={() => setDisconnectOpen(false)}
        onConfirm={() => { setDisconnectOpen(false); void disconnectConnection(channel.id); }}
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
  const { workspace } = useWorkspace();
  const {
    status, connections, error, canManage, instagramEnabled, pendingAction,
    refreshChannels, beginInstagramConnection,
  } = useSalesOperatorChannels();

  const gated = !instagramEnabled;
  const member = !canManage;
  const reason = gated
    ? "Instagram is not enabled for this workspace"
    : member
      ? "Only owners and admins can connect channels"
      : "";

  const soon = (
    <>
      <div className="sec-h"><h3>Coming soon</h3></div>
      <div className="soon-grid">
        {COMING_SOON.map(([name, colour, icon]) => (
          <div className="soon" key={name}>
            <span className="s-ic" style={{ background: colour }}><Icon name={icon} /></span>
            <div><b>{name}</b>Not available yet</div>
          </div>
        ))}
      </div>
    </>
  );

  const head = (
    <div className="page-h">
      <div>
        <h2>Customer channels</h2>
        <p>
          Business messaging accounts Sales Agent can use in {workspace?.name ?? "this workspace"}.
          New channels start with automated replies off.
        </p>
      </div>
      <div className="end">
        <button className="btn" type="button" disabled={Boolean(pendingAction)} onClick={() => void refreshChannels()}>
          <Icon name="i-refresh" /> Refresh
        </button>
        <button
          className="btn primary"
          type="button"
          disabled={Boolean(reason) || Boolean(pendingAction)}
          title={reason || undefined}
          onClick={() => void beginInstagramConnection()}
        >
          <Icon name="i-ig" /> Connect Instagram
        </button>
      </div>
    </div>
  );

  const alerts = (
    <>
      {gated ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>Instagram isn&apos;t enabled for this workspace yet</b>
            <p>Instagram is in beta. Ask your YDeck account manager to turn it on; nothing else is needed on your side.</p>
          </div>
        </div>
      ) : null}
      {member ? (
        <div className="alert info">
          <Icon name="i-info" />
          <div>
            <b>You can view channels</b>
            <p>Ask a workspace owner or admin to connect, pause or change a channel.</p>
          </div>
        </div>
      ) : null}
    </>
  );

  // Cloud is unreachable and we have nothing cached: say so and change nothing.
  if (status === "error" && connections.length === 0) {
    return (
      <>
        {head}
        <div className="card">
          <div className="empty">
            <div className="empty-mark"><Icon name="i-alert" /></div>
            <b>We couldn&apos;t load your channels</b>
            <p>There was a problem reaching YDeck Cloud. Your existing connections haven&apos;t changed.</p>
            <button className="btn primary" type="button" onClick={() => void refreshChannels()}>Try again</button>
            {error?.requestId ? (
              <details className="err-d">
                <summary>Technical details for support</summary>
                <dl>
                  <dt>Request ID</dt><dd>{error.requestId}</dd>
                  <dt>Error</dt><dd>{error.code.toLowerCase()}</dd>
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
          {items.length} connected account{items.length > 1 ? "s" : ""}
        </span>
      </div>
      <div className="stack">
        {items.map((channel) => <ChannelCard key={channel.id} channel={channel} />)}
      </div>
    </div>
  ) : null);

  const list = connections.length ? (
    <>
      {group("Instagram", instagramConnections)}
      {group("Facebook Messenger", facebookConnections)}
      {group("Telegram", telegramConnections)}
      {group("Other channels", otherConnections)}
    </>
  ) : (
    <div className="card">
      <div className="empty">
        <div className="empty-mark"><Icon name="i-chan" /></div>
        <b>No customer channels connected</b>
        <p>
          Connect an eligible professional account linked through Meta&apos;s supported business
          configuration. Personal accounts are not eligible.
        </p>
        <button
          className="btn primary"
          type="button"
          disabled={Boolean(reason)}
          title={reason || undefined}
          onClick={() => void beginInstagramConnection()}
        >
          <Icon name="i-ig" /> Connect Instagram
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
          Updating channel state…
        </p>
      ) : null}
    </>
  );
}
