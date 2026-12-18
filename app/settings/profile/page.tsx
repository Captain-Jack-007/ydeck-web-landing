"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { Alert, Button, Panel, RecoveryState, SettingsHeader, SettingsRow, SkeletonBlock, StatusBadge, TextInput } from "@/components/account/ui";
import { getHumanErrorMessage } from "@/src/api/client";
import { useAccount } from "@/src/providers/account-provider";
import { useI18n } from "@/src/providers/i18n-provider";

export default function ProfilePage() {
  const { profile, profileStatus, profileError, errorDetails, saveProfile, refreshAccount } = useAccount();
  const { t } = useI18n();
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; message: string } | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    if (!profile) {
      return;
    }
    setDisplayName(profile.displayName ?? "");
  }, [profile]);

  const initials = (displayName || profile?.email || profile?.displayName || "Y")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  const avatarUrl = profile?.avatarUrl ?? "";
  const dirty = Boolean(profile && (displayName || "") !== (profile.displayName ?? ""));

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.avatarUrl]);

  useEffect(() => {
    if (!dirty) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  function resetForm() {
    if (!profile) {
      return;
    }
    setDisplayName(profile.displayName ?? "");
    setFieldError(null);
    setFeedback(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) {
      return;
    }
    if (displayName.trim().length > 0 && displayName.trim().length < 2) {
      setFieldError(t("settings.profile.error.nameTooShort"));
      return;
    }
    setBusy(true);
    setFeedback(null);
    setFieldError(null);
    try {
      await saveProfile({
        displayName: displayName.trim() || null,
      });
      await refreshAccount();
      setFeedback({ tone: "success", message: t("settings.profile.saved") });
    } catch (saveError) {
      setFeedback({ tone: "danger", message: getHumanErrorMessage(saveError) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SettingsHeader
        title={t("shell.yourAccount")}
        description={t("settings.profile.header.text")}
      />
      {feedback ? <Alert tone={feedback.tone}>{feedback.message}</Alert> : null}
      {profileStatus === "loading" || profileStatus === "idle" ? (
        <Panel title={t("settings.profile.details.title")} description={t("settings.profile.details.loading")}>
          <SkeletonBlock rows={4} />
        </Panel>
      ) : profileStatus === "error" ? (
        <RecoveryState
          title={t("settings.profile.error.title")}
          description={t("settings.profile.error.text")}
          message={profileError ?? t("settings.profile.error.fallback")}
          requestId={errorDetails?.requestId ?? null}
          category={errorDetails?.category ?? t("settings.profile.error.category")}
          timestamp={errorDetails?.timestamp ?? t("settings.profile.error.noTimestamp")}
          onRetry={() => void refreshAccount()}
        />
      ) : (
        <form className="settings-form-stack" onSubmit={(event) => void handleSubmit(event)}>
          <section className="profile-identity">
            <div className="profile-identity__avatar">
              {avatarUrl && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="" src={avatarUrl} referrerPolicy="no-referrer" onError={() => setAvatarFailed(true)} />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="profile-identity__body">
              <span className="profile-identity__label">{t("settings.profile.identity.label")}</span>
              <div className="profile-identity__heading">
                <h2>{displayName || profile?.email || t("settings.profile.identity.fallbackName")}</h2>
              </div>
              <p>{profile?.email}</p>
            </div>
            <div className="profile-identity__status">
              <StatusBadge tone={profile?.emailVerified ? "success" : "warning"}>{profile?.emailVerified ? t("settings.profile.identity.emailVerified") : t("settings.profile.email.verificationRequired")}</StatusBadge>
              <StatusBadge tone={profile?.accountStatus === "active" ? "success" : "neutral"}>
                {profile?.accountStatus === "active" ? t("settings.profile.identity.accountActive") : profile?.accountStatus ?? t("settings.profile.identity.statusUnavailable")}
              </StatusBadge>
            </div>
          </section>

          <Panel title={t("settings.profile.details.title")} description={t("settings.profile.details.text")}>
            <div className="account-form">
              <TextInput label={t("settings.profile.displayName.label")} value={displayName} error={fieldError} onChange={(event) => setDisplayName(event.target.value)} />
              <div className="settings-row-list settings-row-list--embedded">
                <SettingsRow
                  icon={<MailCheck size={18} />}
                  label={t("settings.profile.email.label")}
                  value={<span title={profile?.email}>{profile?.email}</span>}
                  detail={profile?.emailVerified ? t("settings.profile.email.verifiedText") : t("settings.profile.email.unverifiedText")}
                  status={<StatusBadge tone={profile?.emailVerified ? "success" : "warning"}>{profile?.emailVerified ? t("settings.profile.email.verified") : t("settings.profile.email.verificationRequired")}</StatusBadge>}
                  action={!profile?.emailVerified && profile?.email ? <Link className="account-link" href={`/auth/resend-verification?email=${encodeURIComponent(profile.email)}`}>{t("settings.profile.email.verify")}</Link> : undefined}
                />
              </div>
              <div className="account-actions">
                <Button loading={busy} type="submit" disabled={!dirty}>
                  {t("settings.profile.save")}
                </Button>
                <Button variant="secondary" type="button" disabled={!dirty || busy} onClick={resetForm}>
                  {t("settings.profile.revert")}
                </Button>
              </div>
            </div>
          </Panel>
        </form>
      )}
    </>
  );
}
