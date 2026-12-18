"use client";

import type { CSSProperties, ReactNode } from "react";
import { useI18n } from "@/src/providers/i18n-provider";

/**
 * Loading placeholders for console pages.
 *
 * A page shows one of these while its data is on the way, so nothing reads as
 * "0" or "Not connected" before the server has answered. Once the data is in,
 * the page draws the real values, a real 0 included. An error is never drawn as
 * a skeleton: each page keeps its own error state.
 */

type Size = number | string;

/** One shimmering block. Purely decorative: the wrapper carries the label. */
export function Bone({ w, h = 12, r, className, style }: { w?: Size; h?: Size; r?: Size; className?: string; style?: CSSProperties }) {
  return <span className={className ? `sk ${className}` : "sk"} aria-hidden style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

/** Wraps a skeleton so screen readers hear "Loading" once, not every block. */
export function Loading({ label, className, children }: { label?: string; className?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className={className ? `sk-wrap ${className}` : "sk-wrap"} role="status" aria-busy="true" aria-label={label ?? t("common.loading")}>
      {children}
    </div>
  );
}

/** A card with a heading bar and a few rows, the shape most console cards take. */
export function CardSkeleton({ rows = 3, avatar = false, heading = true }: { rows?: number; avatar?: boolean; heading?: boolean }) {
  return (
    <div className="card sk-card">
      {heading ? <div className="card-h"><Bone w={140} h={14} /></div> : null}
      <ul className="sk-rows">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index}>
            {avatar ? <Bone w={32} h={32} r={9} /> : null}
            <span className="sk-lines">
              <Bone w={`${62 - (index % 3) * 12}%`} h={12} />
              <Bone w={`${40 + (index % 2) * 14}%`} h={10} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Four KPI cards, as on Home. */
export function KpiSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="kpis home-stats">
      {Array.from({ length: count }, (_, index) => (
        <div className="card kpi" key={index}>
          <Bone w="55%" h={11} />
          <Bone w={44} h={26} r={7} />
          <Bone w="70%" h={10} />
        </div>
      ))}
    </div>
  );
}

/** A grid of agent cards, as on Agents. */
export function AgentGridSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="agent-grid">
      {Array.from({ length: count }, (_, index) => (
        <div className="card agent-card sk-card" key={index}>
          <div className="agent-card__top"><Bone w={40} h={40} r={11} /><Bone w={64} h={20} r={999} /></div>
          <div className="agent-card__body"><Bone w="50%" h={15} /><Bone w="90%" h={11} /><Bone w="70%" h={11} /></div>
          <div className="agent-card__foot"><Bone w={90} h={11} /><Bone w={48} h={11} /></div>
        </div>
      ))}
    </div>
  );
}

/** A table with a header row, as on Leads. */
export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="sk-table">
      <div className="sk-table__row sk-table__head" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }, (_, col) => <Bone key={col} w="45%" h={10} />)}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div className="sk-table__row" key={row} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }, (_, col) => <Bone key={col} w={`${col === 0 ? 70 : 50 + ((row + col) % 3) * 10}%`} h={12} />)}
        </div>
      ))}
    </div>
  );
}

/** Home before its data is in: the greeting, the four counts and both columns. */
export function HomeSkeleton() {
  return (
    <Loading className="sk-page">
      <div className="hello">
        <div className="sk-lines"><Bone w={260} h={26} r={8} /><Bone w={340} h={13} /></div>
      </div>
      <KpiSkeleton />
      <div className="grid-main">
        <div className="stack">
          <CardSkeleton rows={4} avatar />
          <CardSkeleton rows={4} avatar />
        </div>
        <div className="stack">
          <CardSkeleton rows={3} avatar />
          <CardSkeleton rows={3} />
        </div>
      </div>
    </Loading>
  );
}

/** The Sales Agent overview before the workflow is in: setup, pipeline, attention. */
export function WorkflowSkeleton({ label }: { label?: string }) {
  return (
    <Loading className="so-workflow" label={label}>
      <CardSkeleton rows={4} avatar />
      <div className="card sk-card">
        <div className="card-h"><Bone w={140} h={14} /></div>
        <div className="sk-tiles">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="sk-tile"><Bone w={28} h={22} r={6} /><Bone w="70%" h={10} /></div>
          ))}
        </div>
      </div>
      <div className="card sk-card">
        <div className="card-h"><Bone w={120} h={14} /></div>
        <div className="sk-tiles">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="sk-tile"><Bone w={28} h={22} r={6} /><Bone w="70%" h={10} /></div>
          ))}
        </div>
      </div>
    </Loading>
  );
}
