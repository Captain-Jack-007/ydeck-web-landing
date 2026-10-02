"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/console/AppShell";

/**
 * Sales Operator no longer brings its own sidebar: the agent's sections live in
 * the "Sales Agent" group of the shared console navigation, so the surface is
 * one module of the workspace rather than a separate application.
 */
export function SalesOperatorShell({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
