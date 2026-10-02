"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { groupDevices } from "@/src/lib/agent-status";
import { getBrowserPlatform, type DesktopPlatform } from "@/src/lib/desktop-platform";
import { formatPlanDate } from "@/src/lib/home-model";
import { useBilling } from "@/src/providers/billing-provider";
import { useDevices } from "@/src/providers/device-provider";

/**
 * Desktop overview, ported from V.desktop() in docs/redesign/ydeck-console.html.
 *
 * Same elements, nesting, class names and copy as the mock; the demo values are
 * replaced with real hooks. Replaces DesktopPortalHome, whose marketing hero,
 * walkthrough video, six-icon capability card and account card are not in the
 * mock and are gone rather than restyled.
 */

const STEPS: [string, string][] = [
  ["Install and connect", "Download YDeck Desktop and pair it with this account."],
  ["Add source material", "Drop in documents, research or notes."],
  ["Generate and review", "YDeck drafts the deck and checks its quality."],
  ["Export and edit", "Open it as editable PPTX or HTML."],
];

const CAPABILITIES: [string, string][] = [
  ["Presentation studio", "Structured decks from your sources"],
  ["Quality review", "Checks layout and facts before export"],
  ["Editable PPTX", "Keep editing in PowerPoint or Keynote"],
  ["Works locally", "Files stay on your computer"],
];

/** A download row. `href` null means there is no build to offer yet. */
function DownloadRow({
  label,
  detail,
  href,
  recommended,
}: {
  label: string;
  detail: string;
  href: string | null;
  recommended: boolean;
}) {
  const content = (
    <>
      <Icon name="i-desktop" size={22} />
      <span><b>{label}</b><small>{detail}</small></span>
      {href
        ? <span className="pill ok">Available</span>
        : <span className="pill idle">Coming soon</span>}
    </>
  );

  // No duplicated warning line under the button: the pill already says it.
  if (!href) {
    return <button className="dl-btn" type="button" disabled>{content}</button>;
  }
  return (
    <a className={`dl-btn${recommended ? " rec" : ""}`} href={href} rel="noopener">
      {content}
    </a>
  );
}

export function DesktopView() {
  const { summary, status: billingStatus } = useBilling();
  const { devices } = useDevices();
  const [platform, setPlatform] = useState<DesktopPlatform>("unknown");

  useEffect(() => { setPlatform(getBrowserPlatform()); }, []);

  // Computers, not pairings. One laptop paired seven times is one computer, and
  // this page used to report it as seven devices.
  const grouped = groupDevices(devices);
  const computers = grouped.computerCount;

  const slidesRow = (summary?.usage ?? []).find((item) => item.metric.toLowerCase().includes("slide"));
  const slides = slidesRow?.used ?? 0;
  const limit = slidesRow?.limit ?? null;
  const resetsOn = slidesRow?.periodEnd ? formatPlanDate(slidesRow.periodEnd) : null;
  const planName = summary?.subscription.planName
    ?? summary?.subscription.planKey
    ?? (billingStatus === "loading" || billingStatus === "idle" ? "Loading" : "Unavailable");

  // Step 1 until a computer is paired, 2 once it is, 4 once slides exist.
  const step = computers ? (slides ? 4 : 2) : 1;
  const percent = limit ? Math.min(100, (slides / limit) * 100) : 0;

  return (
    <>
      <div className="card dk-hero">
        <div>
          <span className="pill info">Beta</span>
          <h2>Create presentations with YDeck Desktop</h2>
          <p>Turn documents, research and ideas into structured, editable presentations on macOS and Windows.</p>
          <div className="muted" style={{ display: "flex", gap: 16, marginTop: 14, flexWrap: "wrap" }}>
            <span>
              <span className={`pill ${computers ? "ok" : "idle"}`}>
                {computers ? `${computers} computer${computers > 1 ? "s" : ""} connected` : "No computer paired"}
              </span>
            </span>
            <Link className="link" href="/settings/devices">
              Manage devices <Icon name="i-arrow" size={14} />
            </Link>
          </div>
        </div>

        {/* No build is published yet, and the release endpoint is the only thing
            that can say otherwise — never a URL written into the page. */}
        <div className="dl">
          <DownloadRow
            label="Download for macOS"
            detail="Apple silicon · not released yet"
            href={null}
            recommended={platform === "macos"}
          />
          <DownloadRow
            label="Windows"
            detail="Not released yet"
            href={null}
            recommended={platform === "windows"}
          />
        </div>
      </div>

      <div className="sec-h"><h3>From source to deck</h3></div>
      <ol className="steps">
        {STEPS.map(([title, detail], index) => (
          <li key={title} className={index + 1 < step ? "done" : index + 1 === step ? "cur" : ""}>
            <b>{title}</b>
            <p>{detail}</p>
          </li>
        ))}
      </ol>

      <div className="cards-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-h">
            <h2>This month</h2>
            <div className="end">
              <Link className="link" href="/settings/billing">Plan <Icon name="i-arrow" size={14} /></Link>
            </div>
          </div>
          <div className="card-b usage">
            <div className="usage-row">
              <div className="l">
                <span>Slides generated</span>
                <span>{limit ? `${slides.toLocaleString("en-US")} / ${limit.toLocaleString("en-US")}` : "—"}</span>
              </div>
              <div
                className={`meter${percent >= 90 ? " warn" : ""}`}
                role="meter"
                aria-valuenow={slides}
                aria-valuemax={limit ?? undefined}
                aria-label="Slides generated"
              >
                <i style={{ width: `${percent}%` }} />
              </div>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {resetsOn ? `Resets on ${resetsOn}. ` : ""}{planName} plan.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h2>What Desktop does</h2></div>
          <div className="caps" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            {CAPABILITIES.map(([title, detail]) => (
              <div key={title}><b>{title}</b><span>{detail}</span></div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
