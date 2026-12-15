"use client";

import { useEffect, useState } from "react";
import { Monitor } from "lucide-react";
import { Alert, Button, ConfirmationDialog, DangerZone, EmptyState, ErrorDetails, Panel, SettingsHeader, SkeletonBlock, StatusBadge, TextInput } from "@/components/account/ui";
import { getHumanErrorMessage } from "@/src/api/client";
import type { AccountDesktopDevice } from "@/src/api/types";
import { groupDevices } from "@/src/lib/agent-status";
import { formatDateTime } from "@/src/lib/format";
import type { Translate } from "@/src/i18n/translate";
import { formatPairingCodeInput, isCompletePairingCode, isPairingFailureDecision } from "@/src/lib/desktop-pairing";
import { useAuth } from "@/src/providers/auth-provider";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";

/** API values like "revoked" are identifiers; the console shows labels. */
function humanLabel(value: string | null | undefined, t: Translate): string | null {
  if (!value) return null;
  switch (value) {
    case "pending":
      return t("settings.devices.device.status.pending");
    case "active":
      return t("settings.devices.device.status.active");
    case "revoked":
      return t("settings.devices.device.status.revoked");
    case "blocked":
      return t("settings.devices.device.status.blocked");
    case "disabled":
      return t("settings.devices.device.status.disabled");
  }
  const words = value.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export default function DevicesPage() {
  const { t, tn, locale } = useI18n();
  const { user, signOut } = useAuth();
  const { devices, status, error, approveCode, denyCode, resetPairingDecision, revokeDevice, revokeAll, pairingDecision, refreshDevices } =
    useDevices();
  // The same selector Home uses, so the two screens cannot disagree about how
  // many computers are connected.
  const grouped = groupDevices(devices);
  const [userCode, setUserCode] = useState("");
  const [reason, setReason] = useState("");
  const [revokeAllConfirmation, setRevokeAllConfirmation] = useState("");
  const [pairingAction, setPairingAction] = useState<"approve" | "deny" | null>(null);
  const [pendingDeviceId, setPendingDeviceId] = useState<string | null>(null);
  const [deviceToRevoke, setDeviceToRevoke] = useState<AccountDesktopDevice | null>(null);
  const [pendingRevokeAll, setPendingRevokeAll] = useState(false);
  const [revokeAllDialogOpen, setRevokeAllDialogOpen] = useState(false);
  const [refreshingDevices, setRefreshingDevices] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [pairingOpen, setPairingOpen] = useState(false);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; message: string } | null>(null);
  const pairingBusy = pairingAction !== null;
  const codeComplete = isCompletePairingCode(userCode);
  const pairingFailure = isPairingFailureDecision(pairingDecision) ? pairingDecision : null;
  const reasonValid = reason.length === 0 || (reason.trim().length >= 3 && reason.trim().length <= 500);
  const hasRevocableDevices = devices.some((device) => device.status !== "revoked");

  useEffect(() => {
    const handleFocus = () => {
      void refreshDevices().catch(() => undefined);
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refreshDevices]);

  useEffect(() => {
    if (pairingDecision.status !== "rate_limited" || !pairingDecision.retryAt) {
      setRetrySeconds(0);
      return;
    }
    const updateCountdown = () => {
      setRetrySeconds(Math.max(0, Math.ceil((pairingDecision.retryAt! - Date.now()) / 1000)));
    };
    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [pairingDecision]);

  async function handleApprove(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPairingAction("approve");
    setFeedback(null);
    try {
      const decision = await approveCode(userCode);
      if (["approved", "expired", "already_used"].includes(decision.status)) {
        setUserCode("");
      }
    } finally {
      setPairingAction(null);
    }
  }

  async function handleDeny() {
    setPairingAction("deny");
    setFeedback(null);
    try {
      const decision = await denyCode(userCode);
      if (["denied", "expired", "already_used"].includes(decision.status)) {
        setUserCode("");
      }
    } finally {
      setPairingAction(null);
    }
  }

  async function handleDeviceRevoke() {
    if (!deviceToRevoke) return false;
    setPendingDeviceId(deviceToRevoke.id);
    setFeedback(null);
    try {
      await revokeDevice(deviceToRevoke.id);
      setFeedback({ tone: "success", message: t("settings.devices.feedback.revoked") });
      return true;
    } catch (error) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(error) });
      return false;
    } finally {
      setPendingDeviceId(null);
    }
  }

  async function handleRevokeAll() {
    setPendingRevokeAll(true);
    setFeedback(null);
    try {
      const result = await revokeAll(reason.trim() || undefined);
      setFeedback({
        tone: "success",
        message: t("settings.devices.feedback.revokedAll", {
          devices: tn("settings.devices.feedback.devices", result.revokedDevices),
          sessions: tn("settings.devices.feedback.sessions", result.revokedSessions),
        }),
      });
      setReason("");
      setRevokeAllConfirmation("");
      return true;
    } catch (error) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(error) });
      return false;
    } finally {
      setPendingRevokeAll(false);
    }
  }

  async function handleRefreshDevices() {
    setRefreshingDevices(true);
    setFeedback(null);
    try {
      await refreshDevices();
    } catch (error) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(error) });
    } finally {
      setRefreshingDevices(false);
    }
  }

  async function handleSwitchAccount() {
    const returnTo = userCode ? `/desktop/pairing?user_code=${encodeURIComponent(userCode)}` : "/desktop/pairing";
    setSwitchingAccount(true);
    try {
      await signOut(returnTo);
    } finally {
      setSwitchingAccount(false);
    }
  }

  return (
    <>
      <SettingsHeader
        title={t("home.desktop.devices")}
        description={t("settings.devices.description")}
        scope="Desktop"
        action={
          <Button
            variant="secondary"
            type="button"
            loading={refreshingDevices}
            disabled={pendingRevokeAll || pendingDeviceId !== null}
            onClick={() => void handleRefreshDevices()}
          >
            {t("settings.devices.refresh")}
          </Button>
        }
      />
      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}
      <Panel
        title={t("settings.devices.pair.title")}
        description={t("settings.devices.pair.text")}
        className="account-panel--feature device-pairing-panel"
        action={!pairingOpen ? (
          <Button type="button" onClick={() => setPairingOpen(true)}>{t("settings.devices.pair.enterCode")}</Button>
        ) : undefined}
      >
        <ol className="pairing-steps pairing-steps--compact">
          <li>
            <span>1</span>
            <div>
              <strong>{t("settings.devices.pair.step1.title")}</strong>
              <small>{t("settings.devices.pair.step1.text")}</small>
            </div>
          </li>
          <li>
            <span>2</span>
            <div>
              <strong>{t("settings.devices.pair.step2.title")}</strong>
              <small>{t("settings.devices.pair.step2.text")}</small>
            </div>
          </li>
          <li>
            <span>3</span>
            <div>
              <strong>{t("settings.devices.pair.step3.title")}</strong>
              <small>{t("settings.devices.pair.step3.text")}</small>
            </div>
          </li>
        </ol>
        {!pairingOpen ? (
          <div className="pairing-idle-state">
            <strong>{t("settings.devices.pair.idle.title")}</strong>
            <span>{t("settings.devices.pair.idle.text")}</span>
          </div>
        ) : null}
        {pairingOpen ? <Alert tone="info">{t("settings.devices.pair.info")}</Alert> : null}
        {pairingDecision.status === "approved" ? (
          <Alert tone="success" title={t("settings.devices.pair.approved.title")}>
            {t("settings.devices.pair.approved.text", {
              name: pairingDecision.response.device.name ?? "YDeck Desktop",
              platform: pairingDecision.response.device.platform,
            })}
          </Alert>
        ) : null}
        {pairingDecision.status === "denied" ? <Alert tone="warning" title={t("settings.devices.pair.denied.title")}>{t("settings.devices.pair.denied.text")}</Alert> : null}
        {pairingFailure ? (
          <div className="pairing-decision-error">
            <Alert tone={pairingFailure.status === "rate_limited" ? "warning" : "danger"}>
              {pairingFailure.status === "rate_limited" && retrySeconds > 0
                ? tn("settings.devices.pair.retryIn", retrySeconds, { message: pairingFailure.message })
                : pairingFailure.message}
            </Alert>
            {pairingFailure.requestId ? (
              <ErrorDetails requestId={pairingFailure.requestId} category="desktop_pairing" timestamp={new Date().toISOString()} />
            ) : null}
          </div>
        ) : null}
        {pairingOpen ? <div className="pairing-account-inline">
          <span><small>{t("settings.devices.pair.approvingAs")}</small><strong>{user?.displayName || user?.primaryEmail || t("settings.devices.pair.accountFallback")}</strong></span>
          <Button variant="ghost" type="button" loading={switchingAccount} disabled={pairingBusy} onClick={() => void handleSwitchAccount()}>
            {t("settings.devices.pair.switchAccount")}
          </Button>
        </div> : null}
        {pairingOpen ? <form className="account-form pairing-form" onSubmit={(event) => void handleApprove(event)}>
          <TextInput
            label={t("settings.devices.pair.code.label")}
            value={userCode}
            onChange={(event) => {
              setUserCode(formatPairingCodeInput(event.target.value));
              resetPairingDecision();
            }}
            hint={t("settings.devices.pair.code.hint")}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={13}
            className="pairing-code-input"
          />
          <div className="account-actions">
            <Button loading={pairingAction === "approve"} loadingLabel={t("settings.devices.pair.approving")} type="submit" disabled={!codeComplete || pairingBusy || retrySeconds > 0}>
              {t("settings.devices.pair.approve")}
            </Button>
            <Button
              variant="secondary"
              loading={pairingAction === "deny"}
              loadingLabel={t("settings.devices.pair.denying")}
              type="button"
              onClick={() => void handleDeny()}
              disabled={!codeComplete || pairingBusy || retrySeconds > 0}
            >
              {t("settings.devices.pair.deny")}
            </Button>
            <Button variant="ghost" type="button" disabled={pairingBusy} onClick={() => {
              setPairingOpen(false);
              setUserCode("");
              resetPairingDecision();
            }}>
              {t("common.cancel")}
            </Button>
          </div>
        </form> : null}
      </Panel>

      <Panel
        title={status === "ready"
          ? tn("settings.devices.computers.title", grouped.computerCount)
          : t("settings.devices.computers.fallbackTitle")}
        description={grouped.pairingCount > grouped.computerCount
          ? tn("settings.devices.computers.grouped", grouped.pairingCount)
          : t("settings.devices.computers.text")}
      >
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {status === "loading" ? (
          <SkeletonBlock rows={4} />
        ) : status === "error" ? (
          <EmptyState
            icon={<Monitor aria-hidden size={20} />}
            title={t("settings.devices.computers.error.title")}
            action={
              <Button type="button" variant="secondary" loading={refreshingDevices} onClick={() => void handleRefreshDevices()}>
                {t("common.tryAgain")}
              </Button>
            }
          >
            {t("settings.devices.computers.error.text")}
          </EmptyState>
        ) : devices.length === 0 ? (
          <EmptyState
            icon={<Monitor aria-hidden size={20} />}
            title={t("settings.devices.computers.empty.title")}
            action={<Button type="button" onClick={() => setPairingOpen(true)}>{t("integrations.devices.pair")}</Button>}
          >
            {t("settings.devices.computers.empty.text")}
          </EmptyState>
        ) : (
          <div className="dev-list">
            {grouped.computers.map((computer) => {
              const device = computer.latest;
              const older = computer.older;
              return (
                <div className="dev-row" key={computer.key}>
                  <span className="dev-row__icon" aria-hidden><Monitor size={19} /></span>

                  <div className="dev-row__body">
                    <strong>{device.name ?? t("settings.devices.device.unnamed")}</strong>
                    <small>
                      {[device.platform, device.architecture].filter(Boolean).join(" · ") || t("settings.devices.device.noPlatform")}
                      {device.appVersion ? ` · YDeck Desktop ${device.appVersion}` : ""}
                    </small>
                    <small>{t("settings.devices.device.lastUsed", { date: formatDateTime(device.lastSeenAt ?? device.firstSeenAt ?? null, locale) })}</small>
                    {/* Why access ended matters more than that it ended: it is
                        the difference between "I did that" and "I did not". */}
                    {device.status === "revoked" && device.revokeReason ? (
                      <small>{t("settings.devices.device.revokedReason", { reason: device.revokeReason.replaceAll("_", " ") })}</small>
                    ) : null}

                    {/* One computer can hold many pairings; listing each as its
                        own machine is what made a single laptop look like seven.
                        The extras stay available, just not as separate rows. */}
                    {older.length > 0 ? (
                      <details className="dev-row__older">
                        <summary>
                          {tn("settings.devices.older.summary", older.length)}
                        </summary>
                        <ul>
                          {older.map((pairing) => (
                            <li key={pairing.id}>
                              <span>
                                {pairing.appVersion
                                  ? t("settings.devices.older.version", { version: pairing.appVersion })
                                  : t("settings.devices.older.noVersion")}
                                {" · "}
                                {t("settings.devices.older.paired", {
                                  date: formatDateTime(pairing.approvedAt ?? pairing.firstSeenAt ?? null, locale),
                                })}
                              </span>
                              <Button
                                variant="ghost"
                                type="button"
                                loading={pendingDeviceId === pairing.id}
                                disabled={pendingDeviceId !== null || pendingRevokeAll || refreshingDevices}
                                onClick={() => setDeviceToRevoke(pairing)}
                              >
                                {t("settings.devices.revoke")}
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </div>

                  <div className="dev-row__end">
                    {device.current ? <StatusBadge tone="current">{t("settings.devices.device.current")}</StatusBadge> : null}
                    {computer.hasActive ? (
                      computer.active.length > 1
                        ? <StatusBadge tone="active">{tn("settings.devices.device.pairings", computer.active.length)}</StatusBadge>
                        : <StatusBadge tone="active">{t("home.desktop.connected")}</StatusBadge>
                    ) : (
                      <StatusBadge tone={device.status ?? "neutral"}>{humanLabel(device.status, t) ?? t("settings.devices.device.status.none")}</StatusBadge>
                    )}
                    {computer.hasActive ? (
                      <Button
                        variant="secondary"
                        type="button"
                        loading={computer.active.some((pairing) => pairing.id === pendingDeviceId)}
                        disabled={pendingDeviceId !== null || pendingRevokeAll || refreshingDevices}
                        onClick={() => setDeviceToRevoke(device)}
                      >
                        {computer.active.length > 1 ? t("settings.devices.revokeAll") : t("settings.devices.revokeAccess")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {hasRevocableDevices ? <DangerZone
        title={t("settings.devices.revokeAll.title")}
        description={t("settings.devices.revokeAll.text")}
      >
        <div className="account-actions">
          <Button variant="danger" type="button" onClick={() => setRevokeAllDialogOpen(true)} disabled={refreshingDevices}>
            {t("settings.devices.revokeAll")}
          </Button>
        </div>
      </DangerZone> : null}
      <ConfirmationDialog
        open={revokeAllDialogOpen}
        title={t("settings.devices.revokeAll.dialog.title")}
        description={t("settings.devices.revokeAll.dialog.text")}
        confirmLabel={t("settings.devices.revokeAll")}
        loading={pendingRevokeAll}
        disabled={revokeAllConfirmation !== "REVOKE" || !reasonValid}
        onCancel={() => {
          setRevokeAllDialogOpen(false);
          setRevokeAllConfirmation("");
          setReason("");
        }}
        onConfirm={() => {
          void (async () => {
            const revoked = await handleRevokeAll();
            if (revoked) {
              setRevokeAllDialogOpen(false);
            }
          })();
        }}
      >
        <div className="account-form">
          <TextInput
            label={t("settings.devices.revokeAll.confirm.label")}
            value={revokeAllConfirmation}
            onChange={(event) => setRevokeAllConfirmation(event.target.value.toUpperCase())}
            autoComplete="off"
          />
          <TextInput
            label={t("settings.devices.revokeAll.reason.label")}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t("home.setup.optional")}
            maxLength={500}
            hint={t("settings.devices.revokeAll.reason.hint")}
            error={reasonValid ? null : t("settings.devices.revokeAll.reason.error")}
          />
        </div>
      </ConfirmationDialog>
      <ConfirmationDialog
        open={deviceToRevoke !== null}
        title={t("settings.devices.revokeOne.title")}
        description={t("settings.devices.revokeOne.text", {
          name: deviceToRevoke?.name ?? t("settings.devices.revokeOne.unnamed"),
        })}
        confirmLabel={t("settings.devices.revokeAccess")}
        loading={pendingDeviceId === deviceToRevoke?.id}
        onCancel={() => setDeviceToRevoke(null)}
        onConfirm={() => {
          void (async () => {
            const revoked = await handleDeviceRevoke();
            if (revoked) setDeviceToRevoke(null);
          })();
        }}
      />
    </>
  );
}
