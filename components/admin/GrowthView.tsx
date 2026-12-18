"use client";

import { useEffect, useState } from "react";
import { AdminNoAccess, adminCan, useAdmin } from "@/components/admin/AdminProvider";
import { getGrowthSummary, type GrowthDays, type GrowthSummary } from "@/src/api/admin";
import { bucketLabel, FUNNEL, seriesMax, stepRate } from "@/src/lib/admin-growth";

const RANGES: GrowthDays[] = [7, 30, 90, 180];
const number = (value: number) => value.toLocaleString("en-US");

/**
 * How people move from a visit to the agent's first reply, from data YDeck
 * keeps itself. No outside analytics service is involved.
 */
export function GrowthView() {
  const admin = useAdmin();
  const allowed = adminCan(admin, "usage.read");
  const [days, setDays] = useState<GrowthDays>(30);
  const [summary, setSummary] = useState<GrowthSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    setError(null);
    getGrowthSummary(days)
      .then((result) => { if (active) setSummary(result); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Growth numbers couldn't load"); });
    return () => { active = false; };
  }, [allowed, days]);

  if (!allowed) return <AdminNoAccess what="growth numbers" />;

  const signupMax = summary ? seriesMax(summary, "signups") : 1;

  return (
    <div className="stack">
      <div className="card">
        <div className="card-h">
          <h2>From visit to first reply</h2>
          <span className="sub">{summary ? `${summary.range.from} to ${summary.range.to}, UTC` : ""}</span>
          <div className="end">
            <div className="seg" role="group" aria-label="Period">
              {RANGES.map((range) => (
                <button key={range} type="button" aria-pressed={days === range} onClick={() => setDays(range)}>{range} days</button>
              ))}
            </div>
          </div>
        </div>
        {error ? <div className="card-b" role="alert">{error}</div> : null}
        {!summary && !error ? <div className="card-b muted">Loading…</div> : null}
        {summary ? (
          <div className="card-b">
            <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
              {FUNNEL.map((step, index) => {
                const rate = stepRate(summary.totals, index);
                return (
                  <div className="card kpi" key={step.metric} title={step.hint}>
                    <span className="lbl">{step.label}</span>
                    <span className="val tnum">{number(summary.totals[step.metric])}</span>
                    <span className="delta">{rate === null ? (index === 0 ? "Start of the journey" : "—") : `${rate}% of the step before`}</span>
                  </div>
                );
              })}
            </div>
            <p className="muted" style={{ fontSize: 13, margin: "12px 0 0" }}>
              Each step is counted in the period it happened, so a share compares two counts, not one group of people. {number(summary.allTimeUsers)} accounts in total.
            </p>
          </div>
        ) : null}
      </div>

      {summary ? (
        <div className="card">
          <div className="card-h"><h2>By {summary.range.bucket}</h2></div>
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">{summary.range.bucket === "week" ? "Week" : "Day"}</th>
                  {FUNNEL.map((step) => <th key={step.metric} scope="col" className="num">{step.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {[...summary.series].reverse().map((point) => (
                  <tr key={point.bucket}>
                    <th scope="row">
                      {bucketLabel(point.bucket, summary.range.bucket)}
                      <span aria-hidden className="admin-bar" style={{ width: `${(point.signups / signupMax) * 100}%` }} />
                    </th>
                    {FUNNEL.map((step) => <td key={step.metric} className="num tnum">{number(point[step.metric])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {summary ? (
        <div className="grid-main" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <TopList title="Top pages" empty="No visits counted yet." rows={summary.topPages.map((row) => [row.path, row.visits])} />
          <TopList title="Where visitors came from" empty="No visits counted yet." rows={summary.topSources.map((row) => [row.source === "direct" ? "Direct or this site" : row.source, row.visits])} />
        </div>
      ) : null}
    </div>
  );
}

function TopList({ title, empty, rows }: { title: string; empty: string; rows: Array<[string, number]> }) {
  return (
    <div className="card">
      <div className="card-h"><h2>{title}</h2></div>
      {rows.length ? (
        <table>
          <tbody>
            {rows.map(([label, count]) => (
              <tr key={label}><td className="mono">{label}</td><td className="num tnum">{number(count)}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <div className="card-b muted">{empty}</div>}
    </div>
  );
}
