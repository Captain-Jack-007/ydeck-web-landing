/**
 * Which pages count as visits to the public site. The signed-in app and the
 * admin panel are not counted: they are product use, not visits.
 */
export const COUNTED_PATHS = new Set([
  "/",
  "/privacy",
  "/terms",
  "/security",
  "/data-deletion",
  "/desktop",
  "/waitlist",
  "/auth/sign-up",
  "/auth/sign-in",
]);

export function shouldCountVisit(
  pathname: string,
  privacy: { doNotTrack?: string | null; globalPrivacyControl?: boolean },
): boolean {
  if (privacy.doNotTrack === "1" || privacy.globalPrivacyControl === true) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return COUNTED_PATHS.has(path);
}
