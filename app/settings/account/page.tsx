"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, MailCheck, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  ConfirmationDialog,
  DangerZone,
  EmptyState,
  Panel,
  SettingsHeader,
  SettingsRow,
  SkeletonBlock,
  StatusBadge,
  TextInput,
} from "@/components/account/ui";
import { cancelAccountDeletion, requestAccountDeletion } from "@/src/api/account";
import { getHumanErrorMessage } from "@/src/api/client";
import { formatDateTime } from "@/src/lib/format";
import { useAccount } from "@/src/providers/account-provider";
import { useAuth } from "@/src/providers/auth-provider";
import { useI18n } from "@/src/providers/i18n-provider";

export default function AccountPage() {
  const { profile, security, profileStatus, securityStatus, profileError, refreshAccount } = useAccount();
  const { reloadUser } = useAuth();
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [currentPassword, setCurrentPassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [accountAction, setAccountAction] = useState<"request-deletion" | "cancel-deletion" | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; message: string } | null>(null);
  const handledDeleteAction = useRef(false);
  const accountBusy = accountAction !== null;
  const accountStatusLabel = profile?.accountStatus === "active"
    ? t("settings.account.status.active")
    : profile?.accountStatus === "deletion_pending"
      ? t("settings.account.status.deletionPending")
      : profile?.accountStatus === "deleted"
        ? t("settings.account.status.deleted")
        : profile?.accountStatus ?? t("common.unavailable");

  useEffect(() => {
    if (
      handledDeleteAction.current ||
      searchParams.get("action") !== "delete-account" ||
      profileStatus !== "ready" ||
      securityStatus !== "ready" ||
      !profile ||
      !security
    ) {
      return;
    }

    handledDeleteAction.current = true;
    if (profile.accountStatus !== "deletion_pending") {
      setDeleteDialogOpen(true);
    }
    router.replace("/settings/account", { scroll: false });
  }, [profile, profileStatus, router, searchParams, security, securityStatus]);

  async function handleDeletionRequest() {
    if (securityStatus !== "ready" || !security) {
      setFeedback({
        tone: "danger",
        message: t("settings.account.error.securityNotLoaded"),
      });
      return;
    }

    setAccountAction("request-deletion");
    setFeedback(null);
    try {
      await requestAccountDeletion({
        confirmation: "DELETE",
        currentPassword: security?.passwordConfigured ? currentPassword || undefined : undefined,
      });
      setCurrentPassword("");
      setDeleteConfirm("");
      setDeleteDialogOpen(false);
      await Promise.all([refreshAccount(), reloadUser()]);
      setFeedback({ tone: "success", message: t("settings.account.deletion.scheduled") });
    } catch (error) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(error) });
    } finally {
      setAccountAction(null);
    }
  }

  async function handleDeletionCancel() {
    setAccountAction("cancel-deletion");
    setFeedback(null);
    try {
      await cancelAccountDeletion();
      await Promise.all([refreshAccount(), reloadUser()]);
      setFeedback({ tone: "success", message: t("settings.account.deletion.canceled") });
    } catch (error) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(error) });
    } finally {
      setAccountAction(null);
    }
  }

  return (
    <>
      <SettingsHeader
        title={t("shell.yourAccount")}
        description={t("settings.account.header.text")}
      />
      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}

      <Panel title={t("settings.account.personal.title")} description={t("settings.account.personal.text")}>
        {profileStatus === "loading" || profileStatus === "idle" ? (
          <SkeletonBlock rows={3} />
        ) : profileStatus === "error" || !profile ? (
          <EmptyState
            title={t("settings.account.error.title")}
            action={<Button type="button" variant="secondary" onClick={() => void refreshAccount()}>{t("settings.account.error.retry")}</Button>}
          >
            {profileError ?? t("settings.account.error.text")}
          </EmptyState>
        ) : (
          <div className="settings-row-list">
            <SettingsRow
              icon={<UserRound size={18} />}
              label={t("settings.account.status.label")}
              value={accountStatusLabel}
              detail={t("settings.account.status.text")}
              status={<StatusBadge tone={profile.accountStatus === "active" ? "active" : "warning"}>{accountStatusLabel}</StatusBadge>}
            />
            <SettingsRow
              icon={<MailCheck size={18} />}
              label={t("settings.account.email.label")}
              value={<span title={profile.email}>{profile.email}</span>}
              detail={profile.emailVerified ? t("settings.account.email.verifiedText") : t("settings.account.email.unverifiedText")}
              status={<StatusBadge tone={profile.emailVerified ? "success" : "warning"}>{profile.emailVerified ? t("settings.account.email.verified") : t("settings.account.email.verificationRequired")}</StatusBadge>}
              action={!profile.emailVerified ? <Link className="account-link" href={`/auth/resend-verification?email=${encodeURIComponent(profile.email)}`}>{t("settings.account.email.verify")}</Link> : undefined}
            />
            <SettingsRow
              icon={<CalendarClock size={18} />}
              label={t("settings.account.created.label")}
              value={formatDateTime(profile.createdAt, locale)}
              detail={t("settings.account.created.text")}
            />
          </div>
        )}
      </Panel>

      <DangerZone title={t("settings.account.delete.title")} description={t("settings.account.delete.text")}>
        {profile?.accountStatus === "deletion_pending" ? (
          <Alert tone="warning">
            {t("settings.account.delete.scheduledFor", { date: formatDateTime(security?.deletionScheduledFor ?? profile.deletionScheduledFor, locale) })}
          </Alert>
        ) : null}
        {securityStatus === "error" ? (
          <Alert tone="warning">{t("settings.account.delete.securityUnavailable")}</Alert>
        ) : null}
        <ul className="lifecycle-consequences">
          <li>{t("settings.account.delete.consequence.sessions")}</li>
          <li>{t("settings.account.delete.consequence.ownership")}</li>
          <li>{t("settings.account.delete.consequence.shared")}</li>
        </ul>
        <div className="account-actions">
          {profile?.accountStatus !== "deletion_pending" ? (
            <Button
              variant="danger"
              type="button"
              disabled={accountBusy || profileStatus !== "ready" || securityStatus !== "ready" || !security}
              onClick={() => setDeleteDialogOpen(true)}
            >
              {t("settings.account.delete.request")}
            </Button>
          ) : (
            <Button
              loading={accountAction === "cancel-deletion"}
              variant="secondary"
              type="button"
              disabled={accountBusy}
              onClick={() => void handleDeletionCancel()}
            >
              {t("settings.account.delete.cancel")}
            </Button>
          )}
        </div>
      </DangerZone>

      <ConfirmationDialog
        open={deleteDialogOpen}
        title={t("settings.account.dialog.title")}
        description={t("settings.account.dialog.text")}
        confirmLabel={t("settings.account.delete.request")}
        loading={accountAction === "request-deletion"}
        disabled={
          securityStatus !== "ready" ||
          !security ||
          deleteConfirm !== "DELETE" ||
          (security.passwordConfigured && !currentPassword)
        }
        onCancel={() => {
          setDeleteDialogOpen(false);
          setDeleteConfirm("");
          setCurrentPassword("");
        }}
        onConfirm={() => void handleDeletionRequest()}
      >
        <div className="account-form">
          {security?.passwordConfigured ? (
            <TextInput
              label={t("settings.account.dialog.password")}
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          ) : null}
          <TextInput
            label={t("settings.account.dialog.confirmLabel", { word: "DELETE" })}
            value={deleteConfirm}
            onChange={(event) => setDeleteConfirm(event.target.value.toUpperCase())}
            hint={t("settings.account.dialog.hint")}
          />
        </div>
      </ConfirmationDialog>
    </>
  );
}
