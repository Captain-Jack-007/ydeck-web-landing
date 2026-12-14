/**
 * One flag per Sales page, and one for the credits panel on Billing.
 *
 * Three rules, all of which exist because the previous version broke each one:
 *
 *  1. **Server-only names.** `FEATURE_*`, not `NEXT_PUBLIC_FEATURE_*`. A
 *     NEXT_PUBLIC value is inlined into the client bundle at build time, so the
 *     same artefact cannot be promoted from staging to production with the flag
 *     flipped, and the value is readable by anyone who opens devtools.
 *
 *  2. **Exactly `"true"`.** Not truthy, not `"1"`, not "anything but empty".
 *     A typo, a quoting mistake or an unset variable all mean off.
 *
 *  3. **Never derived from NODE_ENV.** The earlier version defaulted on when
 *     `NODE_ENV !== "production"`, and `next start` leaves NODE_ENV undefined
 *     here — so every flag defaulted ON in production, the exact opposite of
 *     what the flags are for. Development gets its values from
 *     `.env.development`, like any other configuration.
 *
 * Resolved on the server and passed down through a provider; nothing reads an
 * environment variable in the browser.
 */

export type Feature = "conversations" | "leads" | "agentSetup" | "activity" | "credits";

export type FeatureFlags = Record<Feature, boolean>;

const ENV_NAME: Record<Feature, string> = {
  conversations: "FEATURE_CONVERSATIONS",
  leads: "FEATURE_LEADS",
  agentSetup: "FEATURE_AGENT_SETUP",
  activity: "FEATURE_ACTIVITY",
  credits: "FEATURE_CREDITS",
};

export const FEATURES_OFF: FeatureFlags = {
  conversations: false,
  leads: false,
  agentSetup: false,
  activity: false,
  credits: false,
};

/** Resolve from an environment. Anything that is not exactly "true" is off. */
export function resolveFeatures(env: Record<string, string | undefined> = process.env): FeatureFlags {
  const flags = { ...FEATURES_OFF };
  for (const feature of Object.keys(ENV_NAME) as Feature[]) {
    flags[feature] = env[ENV_NAME[feature]] === "true";
  }
  return flags;
}

/**
 * Which URLs each feature owns, as prefixes.
 *
 * Used by the middleware to refuse a request before anything renders, and by
 * the test that proves a disabled feature's routes are absent.
 */
export const FEATURE_ROUTES: Record<Feature, string[]> = {
  conversations: ["/sales-operator/conversations"],
  leads: ["/sales-operator/leads"],
  agentSetup: ["/sales-operator/agent", "/sales-operator/knowledge"],
  activity: ["/activity"],
  // A panel on the Billing page, not a page of its own: nothing to refuse by URL.
  credits: [],
};

/** The feature owning a path, or null when the path is not feature-gated. */
export function featureForPath(pathname: string): Feature | null {
  for (const feature of Object.keys(FEATURE_ROUTES) as Feature[]) {
    for (const prefix of FEATURE_ROUTES[feature]) {
      if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return feature;
    }
  }
  return null;
}
