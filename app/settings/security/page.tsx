"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { Activity, AtSign, Eye, EyeOff, KeyRound, Laptop, MonitorSmartphone, ShieldCheck } from "lucide-react";
import {
  Alert,
  Button,
  ConfirmationDialog,
  DangerZone,
  EmptyState,
  Panel,
  SettingsHeader,
  SkeletonBlock,
  StatusBadge,
  TextInput,
} from "@/components/account/ui";
import { changePassword, logoutAll, setAccountPassword } from "@/src/api/auth";
import { getHumanErrorMessage } from "@/src/api/client";
import { formatDateTime } from "@/src/lib/format";
import { groupSessions, staleSessionCount } from "@/src/lib/sessions";
import { useAccount } from "@/src/providers/account-provider";
import { useAuth } from "@/src/providers/auth-provider";
import { useI18n } from "@/src/providers/i18n-provider";

function PasswordVisibilityButton({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const Icon = visible ? EyeOff : Eye;
  const label = visible ? t("security.password.hide") : t("security.password.show");

  return (
    <button className="account-field__toggle" type="button" aria-label={label} title={label} onClick={onToggle}>
      <Icon aria-hidden size={17} />
    </button>
  );
}

function SecuritySignal({
  icon,
  label,
  value,
  detail,
  tone = "neutral",
  action,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: "neutral" | "success" | "warning";
  action?: ReactNode;
}) {
  return (
    <article className="security-signal" data-tone={tone}>
      <span className="security-signal__icon" aria-hidden>{icon}</span>
      <div className="security-signal__body">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
      {action ? <div className="security-signal__action">{action}</div> : null}
    </article>
  );
}

export default function SecurityPage() {
  const router = useRouter();
  const { t, tn, locale } = useI18n();
  const {
    security,
    sessions,
    securityStatus,
    sessionsStatus,
    securityError,
    sessionsError,
    refreshAccount,
    revokeSession,
    revokeOtherSessions,
  } = useAccount();
  const { clearSessionState, user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [revokeOthersDialogOpen, setRevokeOthersDialogOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<"password" | "logout-all" | "revoke-others" | null>(null);
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "warning" | "danger"; message: string } | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const busy = busyAction !== null || pendingSessionId !== null;
  const recentSecurityActivity = [
    security?.lastPasswordChangedAt ? { label: t("security.activity.passwordChanged"), at: security.lastPasswordChangedAt } : null,
    security?.lastEmailChangedAt ? { label: t("security.activity.emailChanged"), at: security.lastEmailChangedAt } : null,
  ]
    .filter((item): item is { label: string; at: string } => item !== null)
    .sort((first, second) => new Date(second.at).getTime() - new Date(first.at).getTime())[0];
  const emailVerified = security?.emailVerified === true;
  const passwordConfigured = security?.passwordConfigured === true;
  const recommendedStepCount = Number(!emailVerified) + Number(!passwordConfigured);
  const needsAttention = securityStatus === "ready" && recommendedStepCount > 0;
  const activeSessionCount = sessionsStatus === "ready" ? sessions.length : security?.activeSessionCount ?? 0;
  // Grouped by browser: one laptop signed in 76 times is one row, not 76.
  const sessionGroups = groupSessions(sessions);
  const visibleGroups = showAllSessions ? sessionGroups : sessionGroups.slice(0, 5);
  const staleCount = staleSessionCount(sessionGroups);
  const otherSessionCount = sessions.filter((session) => !session.current).length;

  async function handlePasswordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 10) {
      setPasswordError(t("security.password.tooShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("security.password.mismatch"));
      return;
    }
    setBusyAction("password");
    setFeedback(null);
    try {
      if (passwordConfigured) {
        await changePassword({ currentPassword, newPassword });
      } else {
        await setAccountPassword({ newPassword });
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await refreshAccount();
      setFeedback({ tone: "success", message: t("security.password.updated") });
    } catch (submitError) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(submitError) });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLogoutAll() {
    setBusyAction("logout-all");
    setFeedback(null);
    try {
      await logoutAll();
      clearSessionState();
      setLogoutDialogOpen(false);
      router.push("/auth/sign-in");
    } catch (logoutError) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(logoutError) });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setPendingSessionId(sessionId);
    setFeedback(null);
    try {
      await revokeSession(sessionId);
      setFeedback({ tone: "success", message: t("security.feedback.sessionRevoked") });
    } catch (revokeError) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(revokeError) });
    } finally {
      setPendingSessionId(null);
    }
  }

  /**
   * Signing out a browser means every sign-in it holds, not just the newest.
   * Revoking one at a time would leave the row on screen with a smaller count,
   * which reads as the action having failed.
   */
  async function handleRevokeSessionGroup(sessionIds: string[]) {
    setPendingSessionId(sessionIds[0] ?? null);
    setFeedback(null);
    try {
      const results = await Promise.allSettled(sessionIds.map((id) => revokeSession(id)));
      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length === 0) {
        setFeedback({
          tone: "success",
          message: sessionIds.length > 1
            ? tn("security.feedback.browserSignedOutAll", sessionIds.length)
            : t("security.feedback.browserSignedOut"),
        });
      } else {
        // Partial success is still progress; saying nothing worked would be wrong.
        setFeedback({
          tone: "warning",
          message: tn("security.feedback.partial", sessionIds.length, { done: sessionIds.length - failed.length }),
        });
      }
    } catch (revokeError) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(revokeError) });
    } finally {
      setPendingSessionId(null);
    }
  }

  async function handleRevokeOthers() {
    setBusyAction("revoke-others");
    setFeedback(null);
    try {
      await revokeOtherSessions();
      setRevokeOthersDialogOpen(false);
      setFeedback({ tone: "success", message: t("security.feedback.othersRevoked") });
    } catch (revokeError) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(revokeError) });
    } finally {
      setBusyAction(null);
    }
  }

  const passwordToggle = (
    <PasswordVisibilityButton visible={showPasswords} onToggle={() => setShowPasswords((visible) => !visible)} />
  );

  return (
    <div className="security-page">
      <SettingsHeader
        title={t("shell.yourAccount")}
        description={t("security.header.description")}
        action={securityStatus === "ready" ? (
          <span className={`security-health ${needsAttention ? "security-health--attention" : "security-health--secure"}`}>
            <span aria-hidden />
            {needsAttention
              ? tn("security.health.steps", recommendedStepCount)
              : t("security.health.secure")}
          </span>
        ) : undefined}
      />

      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      {securityStatus === "loading" || securityStatus === "idle" ? (
        <section className="security-posture" aria-label={t("security.posture.loading")}>
          <SkeletonBlock rows={3} />
        </section>
      ) : securityStatus === "error" ? (
        <section className="security-posture security-posture--error">
          <Alert tone="danger">{securityError ?? t("security.posture.loadError")}</Alert>
          <Button type="button" variant="secondary" onClick={() => void refreshAccount()}>
            {t("security.posture.retry")}
          </Button>
        </section>
      ) : (
        <section
          className={`security-posture ${needsAttention ? "security-posture--attention" : "security-posture--secure"}`}
          aria-labelledby="security-posture-title"
        >
          <div className="security-posture__lead">
            <span className="security-posture__mark" aria-hidden><ShieldCheck size={22} /></span>
            <div>
              <h2 id="security-posture-title">{needsAttention ? t("security.posture.title.attention") : t("security.posture.title.secure")}</h2>
              <p>
                {needsAttention
                  ? t("security.posture.text.attention")
                  : t("security.posture.text.secure")}
              </p>
            </div>
          </div>

          <div className="security-posture__signals">
            <SecuritySignal
              label={t("security.signal.email.label")}
              value={emailVerified ? t("security.signal.email.verified") : t("security.signal.email.unverified")}
              tone={emailVerified ? "success" : "warning"}
              icon={<AtSign size={18} />}
              detail={emailVerified ? t("security.signal.email.detailVerified") : t("security.signal.email.detailUnverified")}
              action={
                !emailVerified && user?.primaryEmail ? (
                  <Link href={`/auth/resend-verification?email=${encodeURIComponent(user.primaryEmail)}`}>
                    {t("security.signal.email.action")}
                  </Link>
                ) : undefined
              }
            />
            <SecuritySignal
              label={t("security.signal.password.label")}
              value={passwordConfigured ? t("security.signal.password.configured") : t("common.notSet")}
              tone={passwordConfigured ? "success" : "warning"}
              icon={<KeyRound size={18} />}
              detail={security?.lastPasswordChangedAt ? t("security.signal.password.lastChanged", { date: formatDateTime(security.lastPasswordChangedAt, locale) }) : t("security.signal.password.unique")}
              action={<Link href="#password-security">{passwordConfigured ? t("security.signal.password.change") : t("home.step.password.action")}</Link>}
            />
            <SecuritySignal
              label={t("security.signal.sessions.label")}
              value={t("security.signal.sessions.value", { count: activeSessionCount })}
              icon={<MonitorSmartphone size={18} />}
              detail={t("security.signal.sessions.detail")}
              action={<Link href="#active-sessions">{t("security.signal.sessions.action")}</Link>}
            />
            <SecuritySignal
              label={t("security.signal.devices.label")}
              value={t("security.signal.devices.value", { count: security?.activeDesktopDeviceCount ?? 0 })}
              icon={<Laptop size={18} />}
              detail={t("security.signal.devices.detail")}
              action={<Link href="/settings/devices">{t("security.signal.devices.action")}</Link>}
            />
          </div>

          <div className="security-posture__activity">
            <Activity aria-hidden size={15} />
            <span>{t("home.activity.recent")}</span>
            <strong>{recentSecurityActivity?.label ?? t("security.activity.none")}</strong>
            {recentSecurityActivity ? <time dateTime={recentSecurityActivity.at}>{formatDateTime(recentSecurityActivity.at, locale)}</time> : null}
          </div>
        </section>
      )}

      {securityStatus === "ready" && security ? (
        <div className="security-anchor" id="password-security">
          <Panel
            className="security-password-panel"
            title={passwordConfigured ? t("security.password.title.change") : t("home.step.password.title")}
            description={t("security.password.description")}
          >
            <form
              className={`account-form security-password-form ${passwordConfigured ? "" : "security-password-form--new"}`}
              onSubmit={(event) => void handlePasswordSubmit(event)}
            >
              {passwordConfigured ? (
                <TextInput
                  label={t("security.password.current")}
                  type={showPasswords ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  trailing={passwordToggle}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              ) : null}
              <TextInput
                label={t("security.password.new")}
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                error={passwordError}
                trailing={passwordToggle}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <TextInput
                label={t("security.password.confirm")}
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                trailing={passwordToggle}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              <div className="security-password-form__footer">
                <p>{t("security.password.hint")}</p>
                <Button
                  loading={busyAction === "password"}
                  loadingLabel={t("security.password.updating")}
                  type="submit"
                  disabled={busy || !newPassword || !confirmPassword || (passwordConfigured && !currentPassword)}
                >
                  {passwordConfigured ? t("security.password.submit.change") : t("home.step.password.action")}
                </Button>
              </div>
            </form>
          </Panel>
        </div>
      ) : null}

      <div className="security-anchor" id="active-sessions">
        <Panel
          className="security-sessions-panel"
          title={t("security.sessions.title")}
          description={t("security.sessions.description")}
          action={otherSessionCount > 0 && sessionsStatus === "ready" ? (
            <Button variant="secondary" type="button" disabled={busy} onClick={() => setRevokeOthersDialogOpen(true)}>
              {t("security.sessions.revokeOthers")}
            </Button>
          ) : undefined}
        >
          {sessionsStatus === "loading" || sessionsStatus === "idle" ? (
            <SkeletonBlock rows={4} />
          ) : sessionsStatus === "error" ? (
            <EmptyState
              title={t("security.sessions.errorTitle")}
              action={<Button type="button" variant="secondary" onClick={() => void refreshAccount()}>{t("security.sessions.retry")}</Button>}
            >
              {sessionsError ?? t("security.sessions.loadError")}
            </EmptyState>
          ) : sessions.length === 0 ? (
            <EmptyState title={t("security.sessions.emptyTitle")} icon={<MonitorSmartphone aria-hidden size={20} />}>
              {t("security.sessions.emptyText")}
            </EmptyState>
          ) : (
            <div className="security-session-list">
              {staleCount > 0 ? (
                <p className="security-session-list__note">
                  {tn("security.sessions.staleNote", staleCount)}
                </p>
              ) : null}
              {visibleGroups.map((group) => (
                <div className="security-session" key={group.id}>
                  <span className="security-session__icon" aria-hidden><MonitorSmartphone size={17} /></span>
                  <div className="security-session__body">
                    <strong>
                      {group.label}
                      {group.count > 1 ? <span className="security-session__count"> · {tn("security.sessions.groupCount", group.count)}</span> : null}
                    </strong>
                    <span>{group.detail}</span>
                    <small>{t("security.sessions.lastActive", { date: formatDateTime(group.lastUsedAt, locale) })}</small>
                  </div>
                  <div className="security-session__action">
                    {group.current ? <StatusBadge tone="current">{t("security.sessions.thisBrowser")}</StatusBadge> : (
                      <Button
                        variant="secondary"
                        type="button"
                        loading={group.sessions.some((session) => session.id === pendingSessionId)}
                        loadingLabel={t("security.sessions.signingOut")}
                        disabled={busy}
                        onClick={() => void handleRevokeSessionGroup(group.sessions.map((session) => session.id))}
                      >
                        {group.count > 1 ? t("security.sessions.signOutAll") : t("shell.signOut")}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {sessionGroups.length > 5 ? (
                <button className="security-session-list__toggle" type="button" onClick={() => setShowAllSessions((expanded) => !expanded)}>
                  {showAllSessions ? t("security.sessions.showFewer") : tn("security.sessions.showMore", sessionGroups.length - 5)}
                </button>
              ) : null}
            </div>
          )}
        </Panel>
      </div>

      <DangerZone title={t("security.danger.title")} description={t("security.danger.description")}>
        <p className="account-meta">{t("security.danger.text")}</p>
        <div className="account-actions">
          <Button variant="secondary" type="button" onClick={() => setLogoutDialogOpen(true)}>
            {t("security.danger.action")}
          </Button>
        </div>
      </DangerZone>

      <ConfirmationDialog
        open={revokeOthersDialogOpen}
        title={t("security.revokeOthersDialog.title")}
        description={t("security.revokeOthersDialog.description")}
        confirmLabel={t("security.sessions.revokeOthers")}
        confirmVariant="danger"
        loading={busyAction === "revoke-others"}
        onCancel={() => setRevokeOthersDialogOpen(false)}
        onConfirm={() => void handleRevokeOthers()}
      />

      <ConfirmationDialog
        open={logoutDialogOpen}
        title={t("security.logoutDialog.title")}
        description={t("security.logoutDialog.description")}
        confirmLabel={t("security.sessions.signOutAll")}
        confirmVariant="danger"
        loading={busyAction === "logout-all"}
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={() => void handleLogoutAll()}
      />
    </div>
  );
}
