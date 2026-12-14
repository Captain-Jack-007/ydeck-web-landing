"use client";

import Link from "next/link";
import { ArrowRight, Camera, Laptop, MessagesSquare, Send } from "lucide-react";
import { PageHeader, SectionHeader } from "@/components/console/PageHeader";
import { CardSkeleton, Loading } from "@/components/console/Skeleton";
import { EmptyState, StatusBadge } from "@/components/account/ui";
import { getDesktopConnectionSummary } from "@/src/lib/desktop-portal";
import { isChannelConnected } from "@/src/lib/sales-operator-channels";
import type { MessageKey } from "@/src/i18n/keys";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import type { SalesChannelConnection } from "@/src/api/sales-operator";

const PROVIDER_META: Record<string, { label: string; icon: typeof Camera }> = {
  instagram: { label: "Instagram", icon: Camera },
  facebook: { label: "Facebook Messenger", icon: MessagesSquare },
  telegram: { label: "Telegram", icon: Send },
};

function channelTone(connection: SalesChannelConnection) {
  if (connection.safeErrorCode) return "warning";
  if (isChannelConnected(connection.status)) return "paid";
  return "neutral";
}

/** A status the console has words for; any other is shown as the server names it. */
function channelLabelKey(connection: SalesChannelConnection): MessageKey | null {
  if (connection.safeErrorCode) return "integrations.status.attention";
  if (isChannelConnected(connection.status)) return "integrations.status.connected";
  if (connection.status === "paused") return "channels.health.paused";
  return null;
}

export function IntegrationsPage() {
  const { t, tm } = useI18n();
  const { connections, status: channelsStatus } = useSalesOperatorChannels();
  const { devices, status: devicesStatus } = useDevices();
  const desktop = getDesktopConnectionSummary(devices, devicesStatus);

  return (
    <>
      <PageHeader
        title={t("integrations.title")}
        description={t("integrations.subtitle")}
      />

      <section className="sec" aria-labelledby="integrations-channels">
        <SectionHeader
          title={<span id="integrations-channels">{t("integrations.channels.title")}</span>}
          description={t("integrations.channels.text")}
          action={
            <Link className="link" href="/sales-operator/channels">
              {t("integrations.channels.manage")} <ArrowRight aria-hidden size={14} />
            </Link>
          }
        />

        {channelsStatus === "loading" || channelsStatus === "idle" ? (
          <Loading label={t("integrations.channels.loading")}><CardSkeleton rows={2} avatar heading={false} /></Loading>
        ) : channelsStatus === "error" ? (
          <div className="card sec-wait" role="alert">
            <b>{t("channels.error.title")}</b>
            <p>{t("status.unavailable.detail")}</p>
          </div>
        ) : connections.length === 0 ? (
          <EmptyState
            title={t("integrations.channels.empty.title")}
            action={
              <Link className="account-button account-button--primary" href="/sales-operator/channels">
                {t("integrations.channels.connect")}
              </Link>
            }
          >
            {t("integrations.channels.empty.text")}
          </EmptyState>
        ) : (
          <ul className="card integration-list">
            {connections.map((connection) => {
              const meta = PROVIDER_META[connection.provider] ?? { label: t("integrations.channel"), icon: MessagesSquare };
              const Icon = meta.icon;
              const statusKey = channelLabelKey(connection);
              return (
                <li key={connection.id} className="integration-row">
                  <span className="integration-row__icon" aria-hidden><Icon size={17} /></span>
                  <span className="integration-row__body">
                    <strong>{connection.accountName || meta.label}</strong>
                    <small>{meta.label}{connection.linkedBusinessName ? ` · ${connection.linkedBusinessName}` : ""}</small>
                  </span>
                  <StatusBadge tone={channelTone(connection)}>{statusKey ? t(statusKey) : connection.status.replaceAll("_", " ")}</StatusBadge>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="sec" aria-labelledby="integrations-devices">
        <SectionHeader
          title={<span id="integrations-devices">{t("integrations.devices.title")}</span>}
          description={t("integrations.devices.text")}
          action={
            <Link className="link" href="/settings/devices">
              {t("integrations.devices.manage")} <ArrowRight aria-hidden size={14} />
            </Link>
          }
        />

        {desktop.state === "loading" ? (
          <Loading label={t("integrations.devices.loading")}><CardSkeleton rows={1} avatar heading={false} /></Loading>
        ) : desktop.state === "unavailable" ? (
          <div className="card sec-wait" role="alert">
            <b>{tm(desktop.title)}</b>
            <p>{tm(desktop.detail)}</p>
          </div>
        ) : desktop.activeCount === 0 ? (
          <EmptyState
            title={t("integrations.devices.empty.title")}
            action={
              <Link className="account-button account-button--primary" href="/settings/devices">
                {t("integrations.devices.pair")}
              </Link>
            }
          >
            {t("integrations.devices.empty.text")}
          </EmptyState>
        ) : (
          <ul className="card integration-list">
            <li className="integration-row">
              <span className="integration-row__icon" aria-hidden><Laptop size={17} /></span>
              <span className="integration-row__body">
                <strong>{tm(desktop.title)}</strong>
                <small>{tm(desktop.detail)}</small>
              </span>
              <StatusBadge tone={desktop.state === "attention" ? "warning" : "paid"}>
                {t(desktop.state === "attention" ? "integrations.status.attention" : "integrations.status.active")}
              </StatusBadge>
            </li>
          </ul>
        )}
      </section>
    </>
  );
}
