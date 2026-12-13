import type { AccountDesktopDevice } from "@/src/api/types";
import type { Message } from "@/src/i18n/translate";

export type PortalDataStatus = "idle" | "loading" | "ready" | "error";
export type DesktopConnectionState = "loading" | "unavailable" | "not_connected" | "connected" | "attention";

export type DesktopConnectionSummary = {
  state: DesktopConnectionState;
  title: Message;
  detail: Message;
  activeCount: number;
  latestDevice: AccountDesktopDevice | null;
};

function deviceTimestamp(device: AccountDesktopDevice) {
  const timestamp = device.lastSeenAt ?? device.approvedAt ?? device.firstSeenAt;
  const parsed = timestamp ? Date.parse(timestamp) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getDesktopConnectionSummary(
  devices: AccountDesktopDevice[],
  status: PortalDataStatus,
): DesktopConnectionSummary {
  if (status === "loading" || status === "idle") {
    return {
      state: "loading",
      title: { key: "desktop.summary.loading.title" },
      detail: { key: "desktop.summary.loading.detail" },
      activeCount: 0,
      latestDevice: null,
    };
  }

  if (status === "error") {
    return {
      state: "unavailable",
      title: { key: "desktop.summary.unavailable.title" },
      detail: { key: "desktop.summary.unavailable.detail" },
      activeCount: 0,
      latestDevice: null,
    };
  }

  const activeDevices = devices
    .filter((device) => device.status === "active")
    .sort((first, second) => deviceTimestamp(second) - deviceTimestamp(first));

  if (activeDevices.length > 0) {
    return {
      state: "connected",
      title: { plural: "desktop.summary.connected.title", count: activeDevices.length },
      // The computer's own name when it has one.
      detail: activeDevices[0].name?.trim() ? { text: activeDevices[0].name.trim() } : { key: "desktop.summary.connected.detail" },
      activeCount: activeDevices.length,
      latestDevice: activeDevices[0],
    };
  }

  const attentionDevice = devices.find((device) =>
    device.status === "blocked" || device.status === "revoked" || device.status === "disabled" || device.trustLevel === "blocked",
  );

  if (attentionDevice) {
    return {
      state: "attention",
      title: { key: "desktop.summary.attention.title" },
      detail: { key: attentionDevice.status === "revoked" ? "desktop.summary.attention.revoked" : "desktop.summary.attention.blocked" },
      activeCount: 0,
      latestDevice: attentionDevice,
    };
  }

  return {
    state: "not_connected",
    title: { key: "desktop.summary.none.title" },
    detail: { key: "desktop.summary.none.detail" },
    activeCount: 0,
    latestDevice: null,
  };
}

export function normalizePortalMediaUrl(candidate: string | undefined, appOrigin: string) {
  if (!candidate) {
    return null;
  }

  try {
    const url = new URL(candidate, appOrigin);
    const isLocalHttp = url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    if (url.protocol !== "https:" && !isLocalHttp) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}
