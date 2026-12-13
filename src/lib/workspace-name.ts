import type { Workspace } from "@/src/api/types";

/**
 * The name to show for a workspace.
 *
 * A personal workspace is created with the account's email as its name, so the
 * console was printing a raw email address into the sidebar, truncated at the
 * width of the switcher. That is the account identifier, not a workspace name,
 * and it reads as a bug.
 *
 * This is display only. Nothing is renamed server-side — the stored name is
 * still what the API returns, and an organization workspace always shows the
 * name its owner chose.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function workspaceDisplayName(
  workspace: Pick<Workspace, "name" | "type"> | null | undefined,
  user?: { displayName?: string | null; primaryEmail?: string | null } | null,
): string {
  const name = workspace?.name?.trim();
  if (!name) return "Workspace";
  if (workspace?.type === "organization" || !EMAIL.test(name)) return name;

  // Personal workspace still named after the email it was created with.
  const first = user?.displayName?.trim().split(/\s+/)[0];
  if (first) return `${first}'s workspace`;

  const local = name.split("@")[0]?.replace(/[._-]+/g, " ").trim();
  if (local) return `${local.charAt(0).toUpperCase()}${local.slice(1)}'s workspace`;

  return "Your workspace";
}

/** Up to two initials, matching the mock's avatar tiles ("OF", "S"). */
export function workspaceInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  // "Sardorbek's workspace" should read "S", not "SW".
  if (words.length > 1 && /['’]s$/.test(words[0])) return words[0].charAt(0).toUpperCase();
  return words.slice(0, 2).map((word) => word.charAt(0)).join("").toUpperCase();
}
