"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import { groupDevices } from "@/src/lib/agent-status";
import { getBrowserPlatform, type DesktopPlatform } from "@/src/lib/desktop-platform";
import { formatPlanDate } from "@/src/lib/home-model";
import { useBilling } from "@/src/providers/billing-provider";
import type { MessageKey } from "@/src/i18n/keys";
import { INTL_LOCALE } from "@/src/i18n/locales";
import { useDevices } from "@/src/providers/device-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { Bone, Loading } from "@/components/console/Skeleton";

/**
 * Desktop overview, ported from V.desktop() in docs/redesign/ydeck-console.html.
 *
 * Same elements, nesting, class names and copy as the mock; the demo values are
 * replaced with real hooks. Replaces DesktopPortalHome, whose marketing hero,
 * walkthrough video, six-icon capability card and account card are not in the
 * mock and are gone rather than restyled.
 */

const STEPS: [MessageKey, MessageKey][] = [
  ["desktop.step1.title", "desktop.step1.text"],
  ["desktop.step2.title", "desktop.step2.text"],
  ["desktop.step3.title", "desktop.step3.text"],
  ["desktop.step4.title", "desktop.step4.text"],
];

const CAPABILITIES: [MessageKey, MessageKey][] = [
  ["desktop.cap1.title", "desktop.cap1.text"],
  ["desktop.cap2.title", "desktop.cap2.text"],
  ["desktop.cap3.title", "desktop.cap3.text"],
  ["desktop.cap4.title", "desktop.cap4.text"],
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
  const { t } = useI18n();
  const content = (
    <>
      <Icon name="i-desktop" size={22} />
      <span><b>{label}</b><small>{detail}</small></span>
      {href
        ? <span className="pill ok">{t("desktop.dl.available")}</span>
        : <span className="pill idle">{t("desktop.dl.soon")}</span>}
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
  const { t, tn, locale } = useI18n();
  const number = (value: number) => value.toLocaleString(INTL_LOCALE[locale]);
  const { summary, status: billingStatus } = useBilling();
  const { devices, status: devicesStatus } = useDevices();
  // Until both answer, the page does not say "No computer" or count 0 slides.
  const devicesLoading = devicesStatus === "idle" || devicesStatus === "loading";
  const billingLoading = billingStatus === "idle" || billingStatus === "loading";
  const [platform, setPlatform] = useState<DesktopPlatform>("unknown");

  useEffect(() => { setPlatform(getBrowserPlatform()); }, []);

  // Computers, not pairings. One laptop paired seven times is one computer, and
  // this page used to report it as seven devices.
  const grouped = groupDevices(devices);
  const computers = grouped.computerCount;

  const slidesRow = (summary?.usage ?? []).find((item) => item.metric.toLowerCase().includes("slide"));
  const slides = slidesRow?.used ?? 0;
  const limit = slidesRow?.limit ?? null;
  const resetsOn = slidesRow?.periodEnd ? formatPlanDate(slidesRow.periodEnd, locale) : null;
  const planName = summary?.subscription.planName ?? summary?.subscription.planKey ?? null;

  // Step 1 until a computer is paired, 2 once it is, 4 once slides exist.
  const step = devicesLoading || billingLoading ? 0 : computers ? (slides ? 4 : 2) : 1;
  const percent = limit ? Math.min(100, (slides / limit) * 100) : 0;

  return (
    <>
      <div className="card dk-hero">
        <div>
          <span className="pill info">{t("desktop.beta")}</span>
          <h1>{t("desktop.hero.title")}</h1>
          <p>{t("desktop.hero.text")}</p>
          <div className="muted" style={{ display: "flex", gap: 16, marginTop: 14, flexWrap: "wrap" }}>
            <span>
              {devicesLoading ? (
                <Loading className="sk-inline-wrap"><Bone className="sk-inline" w={96} h={22} r={999} /></Loading>
              ) : (
                <span className={`pill ${computers ? "ok" : "idle"}`}>
                  {computers ? tn("desktop.computers", computers) : t("desktop.noComputer")}
                </span>
              )}
            </span>
            <Link className="link" href="/settings/devices">
              {t("desktop.manageDevices")} <Icon name="i-arrow" size={14} />
            </Link>
          </div>
        </div>

        {/* No build is published yet, and the release endpoint is the only thing
            that can say otherwise — never a URL written into the page. */}
        <div className="dl">
          <DownloadRow
            label={t("desktop.dl.mac")}
            detail={t("desktop.dl.mac.detail")}
            href={null}
            recommended={platform === "macos"}
          />
          <DownloadRow
            label={t("desktop.dl.windows")}
            detail={t("desktop.dl.windows.detail")}
            href={null}
            recommended={platform === "windows"}
          />
        </div>
      </div>

      <div className="sec-h"><h3>{t("desktop.steps.title")}</h3></div>
      <ol className="steps">
        {STEPS.map(([title, detail], index) => (
          <li key={title} className={index + 1 < step ? "done" : index + 1 === step ? "cur" : ""}>
            <b>{t(title)}</b>
            <p>{t(detail)}</p>
          </li>
        ))}
      </ol>

      <div className="cards-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-h">
            <h2>{t("desktop.month.title")}</h2>
            <div className="end">
              <Link className="link" href="/settings/billing">{t("desktop.month.plan")} <Icon name="i-arrow" size={14} /></Link>
            </div>
          </div>
          <div className="card-b usage">
            <div className="usage-row">
              <div className="l">
                <span>{t("desktop.month.slides")}</span>
                <span>{billingLoading ? <Bone className="sk-inline" w={64} h={12} /> : limit ? `${number(slides)} / ${number(limit)}` : "—"}</span>
              </div>
              <div
                className={`meter${percent >= 90 ? " warn" : ""}`}
                role="meter"
                aria-valuenow={slides}
                aria-valuemax={limit ?? undefined}
                aria-label={t("desktop.month.slides")}
              >
                <i style={{ width: `${percent}%` }} />
              </div>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {resetsOn ? `${t("desktop.month.resets", { date: resetsOn })} ` : ""}
              {planName
                ? t("desktop.month.planLine", { plan: planName })
                : t(billingStatus === "loading" || billingStatus === "idle" ? "common.loading" : "common.unavailable")}
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-h"><h2>{t("desktop.caps.title")}</h2></div>
          <div className="caps" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            {CAPABILITIES.map(([title, detail]) => (
              <div key={title}><b>{t(title)}</b><span>{t(detail)}</span></div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
