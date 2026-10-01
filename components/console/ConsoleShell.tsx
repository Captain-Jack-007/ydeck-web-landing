import type { ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";

/**
 * Compatibility wrapper.
 *
 * Every signed-in surface now renders the same AppShell. The old per-section
 * props (sidebar, sidebarClassName, surfaceClassName, beforeContent) are
 * accepted and ignored: sections no longer bring their own chrome, which is
 * what kept Workspace, Sales Operator and Settings looking like three products.
 *
 * Callers should move to AppShell directly; this exists so the migration did
 * not have to touch every route in one commit.
 */
export function ConsoleShell({
  children,
}: {
  children: ReactNode;
  sidebar?: ReactNode;
  sidebarLabel?: string;
  sidebarClassName?: string;
  surfaceClassName?: string;
  beforeContent?: ReactNode;
}) {
  return <AppShell>{children}</AppShell>;
}
