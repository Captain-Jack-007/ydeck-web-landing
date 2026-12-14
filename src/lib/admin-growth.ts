import type { GrowthMetric, GrowthSummary } from "@/src/api/admin";

/** The journey in order, as the admin panel shows it. */
export const FUNNEL: Array<{ metric: GrowthMetric; label: string; hint: string }> = [
  { metric: "visits", label: "Visits to ydeck.app", hint: "Page views on the public site, crawlers left out." },
  { metric: "signups", label: "Sign-ups", hint: "New accounts created." },
  { metric: "verified", label: "Verified email", hint: "Of those sign-ups, how many confirmed their email." },
  { metric: "salesAgentAdded", label: "Added Sales Agent", hint: "Workspaces that added Sales Agent." },
  { metric: "firstChannel", label: "First channel", hint: "Workspaces that connected their first channel." },
  { metric: "firstReply", label: "First reply", hint: "Workspaces where Sales Agent sent its first reply to a customer." },
];

/**
 * Share of the previous step that reached this one, as a whole percent.
 * Null when the previous step is zero, where a percentage would mean nothing.
 * The steps are counted over the same period, not as one group of people
 * followed through, so a share can pass 100%.
 */
export function stepRate(totals: Record<GrowthMetric, number>, index: number): number | null {
  if (index === 0) return null;
  const previous = totals[FUNNEL[index - 1].metric];
  if (!previous) return null;
  return Math.round((totals[FUNNEL[index].metric] / previous) * 100);
}

/** "Dec 8" for a day, "Week of Dec 8" for a week. */
export function bucketLabel(bucket: string, kind: GrowthSummary["range"]["bucket"]): string {
  const date = new Date(`${bucket}T00:00:00Z`);
  const text = date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return kind === "week" ? `Week of ${text}` : text;
}

/** The largest value in a series, at least 1, for drawing bars against. */
export function seriesMax(summary: GrowthSummary, metric: GrowthMetric): number {
  return Math.max(1, ...summary.series.map((point) => point[metric]));
}
