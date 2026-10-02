"use client";

import { createContext, useContext, type ReactNode } from "react";
import { FEATURES_OFF, type Feature, type FeatureFlags } from "@/src/lib/features";

/**
 * Feature flags, resolved on the server and handed down.
 *
 * Client code never reads an environment variable: the flags are server-only
 * names, so in the browser they would always be undefined, and a component that
 * silently read `undefined` would render as though every feature were off.
 *
 * The default is all-off, so a component mounted outside the provider fails
 * closed rather than guessing.
 */
const FeatureContext = createContext<FeatureFlags>(FEATURES_OFF);

export function FeatureProvider({ value, children }: { value: FeatureFlags; children: ReactNode }) {
  return <FeatureContext.Provider value={value}>{children}</FeatureContext.Provider>;
}

export function useFeatures(): FeatureFlags {
  return useContext(FeatureContext);
}

export function useFeature(feature: Feature): boolean {
  return useContext(FeatureContext)[feature];
}
