"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";

/**
 * The Settings section on screen. Inside the Settings window the address
 * stays the page underneath (/sales-operator, say), so a section's own tabs
 * ask this instead of the address to know which of them is open.
 */
export const SettingsAtContext = createContext<string | null>(null);

/** The open Settings section inside the window, or the address outside it. */
export function useSettingsAt(): string {
  const pathname = usePathname() ?? "";
  return useContext(SettingsAtContext) ?? pathname;
}
