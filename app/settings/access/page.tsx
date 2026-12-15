"use client";

import { useEffect, useRef, useState } from "react";
import { Building2, ChevronDown, ShieldCheck, UsersRound } from "lucide-react";
import {
  Alert,
  Button,
  EmptyState,
  Panel,
  SettingsHeader,
  SettingsRow,
  SkeletonBlock,
  StatusBadge,
  WorkspaceRequiredState,
} from "@/components/account/ui";
import { getHumanErrorMessage } from "@/src/api/client";
import { listWorkspaceMembers } from "@/src/api/workspace";
import type { WorkspaceMember } from "@/src/api/types";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import type { Translate, TranslatePlural } from "@/src/i18n/translate";

function titleCase(value: string) {
  return value.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function roleDescription(role: string | undefined, permissionCount: number, t: Translate, tn: TranslatePlural) {
  if (role === "owner") return t("settings.access.role.ownerText");
  if (role === "admin") return t("settings.access.role.adminText");
  if (role === "viewer") return t("settings.access.role.viewerText");
  if (role === "member") return t("settings.access.role.memberText");
  return permissionCount > 0 ? tn("settings.access.role.capabilities", permissionCount) : t("settings.access.role.noPermissions");
}

/** The four roles the server defines read in the person's language; any other comes through as it is. */
function roleLabel(role: string | null | undefined, t: Translate): string | null {
  if (role === "owner") return t("shell.role.owner");
  if (role === "admin") return t("settings.access.role.admin");
  if (role === "member") return t("shell.role.member");
  if (role === "viewer") return t("settings.access.role.viewer");
  return humanLabel(role);
}

/** The workspace statuses the server defines, translated; any other comes through as it is. */
function workspaceStatusLabel(status: string | null | undefined, t: Translate): string | null {
  if (status === "active") return t("settings.access.workspace.status.active");
  if (status === "suspended") return t("settings.access.workspace.status.suspended");
  if (status === "archived") return t("settings.access.workspace.status.archived");
  return humanLabel(status);
}

/**
 * Turn an API value into something a person reads.
 *
 * "active", "owner" and "past_due" are identifiers. Rendering them directly put
 * raw backend vocabulary on screen in lowercase, next to sentence-case copy.
 */
function humanLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  const words = value.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export default function WorkspaceAccessPage() {
  const { workspace, membership, permissions, status, error, refreshWorkspace } = useWorkspace();
  const { t, tn } = useI18n();
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [membersStatus, setMembersStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [membersError, setMembersError] = useState<string | null>(null);
  const latestWorkspaceId = useRef<string | null>(workspace?.id ?? null);
  const canReadMembers = permissions.includes("member.read");
  const permissionGroups = permissions.reduce<Record<string, string[]>>((groups, permission) => {
    const [area, ...parts] = permission.split(".");
    const label = titleCase(parts.join(" ") || "access");
    groups[area] = [...(groups[area] ?? []), label];
    return groups;
  }, {});

  useEffect(() => {
    latestWorkspaceId.current = workspace?.id ?? null;
    setMembers([]);
    setMembersStatus("idle");
    setMembersError(null);
  }, [workspace?.id]);

  async function loadMembers() {
    if (!workspace?.id || !canReadMembers) return;
    const workspaceId = workspace.id;
    setMembersStatus("loading");
    setMembersError(null);
    try {
      const nextMembers = await listWorkspaceMembers(workspaceId);
      if (latestWorkspaceId.current === workspaceId) {
        setMembers(nextMembers);
        setMembersStatus("ready");
      }
    } catch (loadError) {
      setMembersError(getHumanErrorMessage(loadError));
      setMembersStatus("error");
    }
  }

  return (
    <>
      <SettingsHeader
        title={t("shell.workspaceAccess")}
        description={t("settings.access.header.text")}
        scope="Workspace"
      />
      {!workspace ? (
        <WorkspaceRequiredState
          title={t("settings.access.required.title")}
          description={t("settings.access.required.text")}
        />
      ) : (
        <>
          {error ? <Alert tone="warning">{error}</Alert> : null}
          <Panel title={t("settings.access.summary.title")} description={t("settings.access.summary.text")} className="account-panel--feature">
            {status === "loading" || status === "idle" ? (
              <SkeletonBlock rows={3} />
            ) : status === "error" ? (
              <EmptyState
                title={t("settings.access.error.title")}
                action={<Button type="button" variant="secondary" onClick={() => void refreshWorkspace()}>{t("settings.access.error.retry")}</Button>}
              >
                {t("settings.access.error.text")}
              </EmptyState>
            ) : (
              <div className="settings-row-list">
                <SettingsRow
                  icon={<Building2 size={18} />}
                  label={t("settings.access.workspace.label")}
                  value={workspace.name}
                  detail={workspace.type === "personal" ? t("settings.access.workspace.personal") : t("settings.access.workspace.organization")}
                  status={<StatusBadge tone={workspace.status ?? "neutral"}>{workspaceStatusLabel(workspace.status, t) ?? t("settings.access.workspace.status.active")}</StatusBadge>}
                />
                <SettingsRow
                  icon={<ShieldCheck size={18} />}
                  label={t("settings.access.level.label")}
                  value={membership?.role ? t("settings.access.level.value", { role: roleLabel(membership.role, t) ?? titleCase(membership.role) }) : t("shell.workspaceAccess")}
                  detail={roleDescription(membership?.role, permissions.length, t, tn)}
                  status={<StatusBadge tone={membership?.role ?? "neutral"}>{roleLabel(membership?.role, t) ?? t("common.unavailable")}</StatusBadge>}
                />
                <SettingsRow
                  icon={<UsersRound size={18} />}
                  label={t("nav.members")}
                  value={membersStatus === "ready" ? tn("settings.access.members.count", members.length) : t("settings.access.members.onRequest")}
                  detail={canReadMembers ? t("settings.access.members.canRead") : t("settings.access.members.cannotRead")}
                  action={canReadMembers ? (
                    <Button type="button" variant="secondary" loading={membersStatus === "loading"} onClick={() => void loadMembers()}>
                      {membersStatus === "ready" ? t("settings.access.members.refresh") : t("settings.access.members.view")}
                    </Button>
                  ) : undefined}
                />
              </div>
            )}
          </Panel>

          {permissions.length ? (
            <details className="permission-disclosure">
              <summary>
                <span><ShieldCheck aria-hidden size={17} /><strong>{t("settings.access.permissions.title")}</strong><small>{tn("settings.access.permissions.count", permissions.length)}</small></span>
                <ChevronDown aria-hidden size={17} />
              </summary>
              <div className="permission-groups">
                {Object.entries(permissionGroups).map(([area, entries]) => (
                  <section key={area}>
                    <h3>{titleCase(area)}</h3>
                    <div>{entries.map((entry) => <span key={`${area}-${entry}`}>{entry}</span>)}</div>
                  </section>
                ))}
              </div>
            </details>
          ) : null}

          {membersError ? <Alert tone="danger">{membersError}</Alert> : null}
          {membersStatus === "ready" ? (
            <Panel title={t("settings.access.list.title")} description={t("settings.access.list.text")}>
              {members.length ? (
                <div className="member-list">
                  {members.map((member) => (
                    <div className="member-row" key={member.id ?? `${member.email}-${member.role}`}>
                      <span className="member-row__avatar" aria-hidden>{(member.displayName ?? member.email ?? "M").charAt(0).toUpperCase()}</span>
                      <div>
                        <strong>{member.displayName ?? member.email ?? t("settings.access.list.fallbackName")}</strong>
                        <small>{member.email ?? t("settings.access.list.noEmail")}</small>
                      </div>
                      <StatusBadge tone={member.role ?? "member"}>{roleLabel(member.role, t) ?? t("shell.role.member")}</StatusBadge>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title={t("settings.access.list.empty.title")}>{t("settings.access.list.empty.text")}</EmptyState>
              )}
            </Panel>
          ) : null}
        </>
      )}
    </>
  );
}
