/**
 * One flag per Sales page.
 *
 * These replaced a single NEXT_PUBLIC_CONSOLE_PREVIEW flag that gated four
 * "planned screens". The server audit showed the routes behind them already
 * exist, so the pages are real; the flags now exist only to hold each one back
 * until the server deploy that serves it is live.
 *
 * Default on in development, off in production — so the pages are exercised
 * every day locally without a release depending on an env var being set.
 */

type FlagName = "conversations" | "leads" | "agentSetup" | "activity";

const ENV: Record<FlagName, string | undefined> = {
  // Read as literals: Next inlines NEXT_PUBLIC_* at build time only when the
  // whole expression is static, so these cannot be built from a variable.
  conversations: process.env.NEXT_PUBLIC_FEATURE_CONVERSATIONS,
  leads: process.env.NEXT_PUBLIC_FEATURE_LEADS,
  agentSetup: process.env.NEXT_PUBLIC_FEATURE_AGENT_SETUP,
  activity: process.env.NEXT_PUBLIC_FEATURE_ACTIVITY,
};

function enabled(name: FlagName): boolean {
  const value = ENV[name];
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;

  // Development is the only case that defaults ON, and it is tested for
  // explicitly. `NODE_ENV !== "production"` looks equivalent and is not:
  // `next start` leaves NODE_ENV undefined in this setup, so that test was
  // true on a production server and every flag defaulted on.
  return process.env.NODE_ENV === "development";
}

export const FEATURES = {
  conversations: enabled("conversations"),
  leads: enabled("leads"),
  agentSetup: enabled("agentSetup"),
  activity: enabled("activity"),
} as const;

export type Feature = keyof typeof FEATURES;
