"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Camera,
  Check,
  ChevronRight,
  Database,
  Hand,
  Headphones,
  LayoutGrid,
  LineChart,
  MessageCircle,
  MessagesSquare,
  Menu,
  PanelsTopLeft,
  Plus,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LandingReportTemplatesPayload } from "@/src/api/report-templates";
import { useAuth } from "@/src/providers/auth-provider";
import { BrandLockup } from "./BrandLockup";
import { contactHref, languageOptions } from "./constants";
import { landingCopy } from "./landingCopy";
import type { Locale } from "./types";
import { localizedPath } from "./utils/routes";

type DemoMessage = { id: number; role: "customer" | "agent" | "human"; text: string };

/* ---------------------------------------------------------------------------
   Illustrative demo

   Entirely local. Nothing here calls an API, touches a real channel, or leaves
   the component — the reply field never transmits what is typed.
   ------------------------------------------------------------------------- */

function SalesOperatorDemo({ copy }: { copy: (typeof landingCopy)["en"]["demo"] }) {
  const initial: DemoMessage[] = [
    { id: 1, role: "customer", text: copy.customer },
    { id: 2, role: "agent", text: copy.agentReply },
  ];

  const [messages, setMessages] = useState<DemoMessage[]>(initial);
  const [humanControl, setHumanControl] = useState(false);
  const [automation, setAutomation] = useState(true);
  const [draft, setDraft] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const inputId = useId();

  // Reset when the locale changes so the sample conversation stays translated.
  useEffect(() => {
    setMessages(initial);
    setHumanControl(false);
    setAutomation(true);
    setDraft("");
    setAnnouncement("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [copy.customer]);

  // A human takeover always wins over the automation switch. Turning general
  // automation on must never silently resume replies in a conversation a
  // person has taken over.
  const agentReplying = automation && !humanControl;

  function takeOver() {
    setHumanControl(true);
    setAnnouncement(copy.announceTakeover);
  }

  function reset() {
    setMessages(initial);
    setHumanControl(false);
    setAutomation(true);
    setDraft("");
    setAnnouncement(copy.announceReset);
  }

  function sendReply(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((current) => [...current, { id: current.length + 1, role: "human", text }]);
    setDraft("");
  }

  return (
    <div className="yd-demo">
      <div className="yd-demo__bar">
        <span className="yd-demo__title">
          <PanelsTopLeft size={17} aria-hidden /> {copy.title}
        </span>
        <span className="yd-demo__tag">{copy.label}</span>
      </div>

      <div className="yd-demo__body">
        <nav className="yd-demo__rail" aria-label={copy.nav.label}>
          <span className="yd-demo__rail-label">{copy.nav.label}</span>
          <span className="is-active"><MessagesSquare size={14} aria-hidden /> {copy.nav.conversations}</span>
          <span><UserRoundCheck size={14} aria-hidden /> {copy.nav.leads}</span>
          <span><Radio size={14} aria-hidden /> {copy.nav.channels}</span>
          <span><BookOpen size={14} aria-hidden /> {copy.nav.knowledge}</span>
        </nav>

        <div className="yd-demo__thread">
          <div className="yd-demo__channel">
            <Camera size={16} aria-hidden />
            <strong>{copy.channel}</strong>
            <span className={`yd-pill ${humanControl ? "yd-pill--soon" : "yd-pill--live"}`}>
              {agentReplying ? copy.agentOn : copy.agentPaused}
            </span>
          </div>

          <div className="yd-demo__messages">
            {messages.map((message) => (
              <div key={message.id} className={`yd-msg yd-msg--${message.role}`}>
                <small>{copy.roles[message.role]}</small>
                {message.text}
              </div>
            ))}
          </div>

          <p className="yd-demo__source">
            <ShieldCheck size={14} aria-hidden /> {copy.source}
          </p>

          {humanControl ? (
            <form className="yd-demo__composer" onSubmit={sendReply}>
              <label className="yd-sr" htmlFor={inputId}>{copy.replyPlaceholder}</label>
              <input
                id={inputId}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={copy.replyPlaceholder}
                autoComplete="off"
              />
              <button className="yd-btn yd-btn--primary yd-btn--sm" type="submit">{copy.send}</button>
            </form>
          ) : null}
        </div>

        <div className="yd-demo__side">
          <h4>{copy.lead}</h4>
          <dl className="yd-demo__facts">
            <div><dt>{copy.fields.size}</dt><dd>{copy.values.size}</dd></div>
            <div><dt>{copy.fields.interest}</dt><dd>{copy.values.interest}</dd></div>
            <div><dt>{copy.fields.status}</dt><dd>{copy.values.status}</dd></div>
          </dl>

          <p className="yd-demo__state" data-human={humanControl}>
            {humanControl ? copy.humanControl : agentReplying ? copy.agentOn : copy.agentPaused}
          </p>

          <div className="yd-demo__actions">
            {humanControl ? (
              <button className="yd-btn yd-btn--secondary yd-btn--sm" type="button" onClick={reset}>
                {copy.reset}
              </button>
            ) : (
              <>
                <button className="yd-btn yd-btn--primary yd-btn--sm" type="button" onClick={takeOver}>
                  <Hand size={14} aria-hidden /> {copy.takeOver}
                </button>
                <button
                  className="yd-btn yd-btn--secondary yd-btn--sm"
                  type="button"
                  aria-pressed={automation}
                  onClick={() => setAutomation((value) => !value)}
                >
                  <span className="yd-demo__toggle-label">{copy.automation}</span>
                  <span className="yd-demo__toggle-val">{automation ? copy.automationOn : copy.automationOff}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <p className="yd-sr" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

export function YDeckPage({
  initialLocale,
}: {
  initialLocale: Locale;
  initialReportTemplates?: LandingReportTemplatesPayload;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { status: authStatus } = useAuth();
  const isAuthenticated = authStatus === "authenticated";
  // Guest actions appear only once auth has definitively resolved, so a
  // signed-in visitor never sees "Sign in" flash while the session restores.
  const showGuestActions = authStatus === "unauthenticated" || authStatus === "error";
  const t = landingCopy[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Language is reflected in the URL so a chosen locale survives a reload and
  // can be shared, matching how the rest of the site reads ?lang=.
  function handleLocaleChange(nextLocale: Locale) {
    setLocale(nextLocale);
    setMenuOpen(false);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("lang", nextLocale);
    window.history.replaceState({}, "", url);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const nav: [string, string][] = [
    [t.nav.product, "#product"],
    [t.nav.how, "#how-it-works"],
    [t.nav.agents, "#agents"],
    [t.nav.pricing, "#pricing"],
  ];

  const primaryHref = isAuthenticated ? "/workspace" : "/auth/sign-up";
  const primaryLabel = isAuthenticated ? t.cta.console : t.cta.try;
  const year = 2026;

  return (
    <div className="yd">
      <a className="yd-sr" href="#main">{t.a11y.skip}</a>

      {/* --- A. Header ---------------------------------------------------- */}
      <header className="yd-header">
        <div className="yd-shell yd-header__bar">
          <a className="yd-brand" href={localizedPath("/", locale)} aria-label="ydeck">
            <BrandLockup size={30} />
          </a>

          <nav className="yd-header__nav" aria-label="Main">
            {nav.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>

          <div className="yd-header__actions">
            <div className="yd-lang" role="group" aria-label={t.a11y.language}>
              {languageOptions.map((option) => (
                <button
                  key={option.locale}
                  type="button"
                  aria-pressed={locale === option.locale}
                  onClick={() => handleLocaleChange(option.locale)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {showGuestActions ? <a className="yd-signin" href="/auth/sign-in">{t.cta.signIn}</a> : null}
            <a className="yd-btn yd-btn--primary yd-btn--sm" href={primaryHref}>{primaryLabel}</a>
            <button
              ref={menuButtonRef}
              className="yd-burger"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="agent-mobile-nav"
              aria-label={menuOpen ? t.a11y.closeMenu : t.a11y.openMenu}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
            </button>
          </div>
        </div>

        <div className="yd-shell">
          <div id="agent-mobile-nav" className="yd-mobile-nav" data-open={menuOpen}>
            {nav.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)}>
                {label} <ChevronRight size={16} aria-hidden />
              </a>
            ))}
            <div className="yd-lang yd-lang--mobile" role="group" aria-label={t.a11y.language}>
              {languageOptions.map((option) => (
                <button
                  key={option.locale}
                  type="button"
                  aria-pressed={locale === option.locale}
                  onClick={() => handleLocaleChange(option.locale)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="yd-mobile-nav__cta">
              {showGuestActions ? (
                <a className="yd-btn yd-btn--secondary" href="/auth/sign-in">{t.cta.signIn}</a>
              ) : null}
              <a className="yd-btn yd-btn--primary" href={primaryHref}>{primaryLabel}</a>
            </div>
          </div>
        </div>
      </header>

      <main id="main">
        {/* --- B + C. Hero and demo -------------------------------------- */}
        <section className="yd-hero">
          <div className="yd-shell yd-hero__grid">
            <div>
              <span className="yd-eyebrow">{t.hero.eyebrow}</span>
              <h1>{t.hero.title[0]}<br />{t.hero.title[1]}</h1>
              <p className="yd-hero__sub">{t.hero.sub}</p>
              <div className="yd-hero__cta">
                <a className="yd-btn yd-btn--primary" href={primaryHref}>
                  {primaryLabel} <ArrowRight size={17} aria-hidden />
                </a>
                <a className="yd-btn yd-btn--secondary" href={contactHref}>{t.cta.demo}</a>
              </div>
              <p className="yd-hero__note">
                <Sparkles size={16} aria-hidden /> {t.hero.note}
              </p>
            </div>
            <SalesOperatorDemo copy={t.demo} />
          </div>
        </section>

        {/* --- D. Foundation strip --------------------------------------- */}
        <section className="yd-section yd-section--tint" style={{ paddingBlock: "36px" }}>
          <div className="yd-shell yd-foundation">
            {([
              [<Database key="k" size={19} aria-hidden />, t.foundation.knowledge],
              [<Radio key="c" size={19} aria-hidden />, t.foundation.channels],
              [<Users key="o" size={19} aria-hidden />, t.foundation.oversight],
            ] as const).map(([icon, [title, text]]) => (
              <div key={title}>
                <span className="yd-ico">{icon}</span>
                <span><strong>{title}</strong><small>{text}</small></span>
              </div>
            ))}
          </div>
        </section>

        {/* --- E. How it works ------------------------------------------- */}
        <section className="yd-section" id="how-it-works">
          <div className="yd-shell">
            <div className="yd-section-head">
              <h2 className="yd-h2">{t.how.title}</h2>
              <p className="yd-lead">{t.how.sub}</p>
            </div>
            <div className="yd-stages">
              {t.how.stages.map((stage, index) => (
                <article className="yd-stage" key={stage.title}>
                  <span className="yd-stage__n">{index + 1}</span>
                  <h3>{stage.title}</h3>
                  <p>{stage.text}</p>
                  <div className="yd-frag">
                    <strong>{stage.fragTitle}</strong>
                    <p>{stage.fragText}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* --- F. Company workspace overview ------------------------------ */}
        <section className="yd-section yd-section--tint" id="workspace">
          <div className="yd-shell">
            <div className="yd-section-head">
              <span className="yd-eyebrow">{t.workspace.eyebrow}</span>
              <h2 className="yd-h2">{t.workspace.title[0]}<br />{t.workspace.title[1]}</h2>
              <p className="yd-lead">{t.workspace.lead}</p>
            </div>
            <div className="yd-platform">
              {t.workspace.cols.map((col, index) => (
                <div className="yd-platform__col" key={col.title}>
                  <span className="yd-ico">
                    {index === 0 ? <Database size={19} aria-hidden /> : index === 1 ? <Bot size={19} aria-hidden /> : index === 2 ? <Users size={19} aria-hidden /> : <LayoutGrid size={19} aria-hidden />}
                  </span>
                  <h3>{col.title}</h3>
                  <ul>{col.items.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* --- G. Sales Agent / Sales Operator ---------------------------- */}
        <section className="yd-section" id="product">
          <div className="yd-shell">
            <div className="yd-section-head">
              <h2 className="yd-h2">{t.product.title[0]}<br />{t.product.title[1]}</h2>
            </div>
            <div className="yd-pair">
              <article className="yd-panel yd-panel--agent">
                <span className="yd-panel__role">{t.product.agent.role}</span>
                <h3>{t.product.agent.name}</h3>
                <ul className="yd-list">
                  {t.product.agent.items.map((item) => (
                    <li key={item}><Check size={16} aria-hidden /><span>{item}</span></li>
                  ))}
                </ul>
              </article>
              <article className="yd-panel yd-panel--operator">
                <span className="yd-panel__role">{t.product.operator.role}</span>
                <h3>{t.product.operator.name}</h3>
                <ul className="yd-list">
                  {t.product.operator.items.map((item) => (
                    <li key={item}><Check size={16} aria-hidden /><span>{item}</span></li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* --- H. Channels ------------------------------------------------ */}
        <section className="yd-section yd-section--tint" id="channels">
          <div className="yd-shell">
            <div className="yd-section-head">
              <h2 className="yd-h2">{t.channels.title}</h2>
              <p className="yd-lead">{t.channels.sub}</p>
            </div>
            <div className="yd-channels">
              {t.channels.items.map((channel, index) => (
                <article className={`yd-channel${channel.live ? " yd-channel--live" : ""}`} key={channel.name}>
                  <span className="yd-ico">
                    {index === 0 ? <Camera size={19} aria-hidden /> : index === 1 ? <Send size={19} aria-hidden /> : index === 2 ? <MessageCircle size={19} aria-hidden /> : <MessagesSquare size={19} aria-hidden />}
                  </span>
                  <strong>{channel.name}</strong>
                  <p>{channel.text}</p>
                  <span className={`yd-pill ${channel.live ? "yd-pill--beta" : "yd-pill--soon"}`}>
                    {channel.live ? t.channels.beta : t.channels.soon}
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* --- I. Company knowledge --------------------------------------- */}
        <section className="yd-section" id="knowledge">
          <div className="yd-shell yd-split">
            <div>
              <span className="yd-eyebrow">{t.knowledge.eyebrow}</span>
              <h2 className="yd-h2">{t.knowledge.title}</h2>
              <p className="yd-lead">{t.knowledge.lead}</p>
              <ul className="yd-list" style={{ marginTop: 28 }}>
                {t.knowledge.points.map((point) => (
                  <li key={point.title}>
                    <Check size={16} aria-hidden />
                    <span><strong>{point.title}.</strong> {point.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="yd-know">
              <div className="yd-know__head">
                <BookOpen size={16} aria-hidden />
                <strong>{t.knowledge.panelTitle}</strong>
                <span className="yd-demo__tag">{t.knowledge.panelNote}</span>
              </div>
              <div className="yd-know__rows">
                {t.knowledge.rows.map((row) => (
                  <div className="yd-know__row" key={row.title}>
                    <span className="yd-ico" style={{ height: 34, width: 34 }}><BookOpen size={16} aria-hidden /></span>
                    <span><strong>{row.title}</strong><small>{row.text}</small></span>
                    <Check size={16} aria-hidden style={{ color: "var(--blue)" }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* --- J. Human control (dark) ------------------------------------ */}
        <section className="yd-section yd-dark">
          <div className="yd-shell yd-split">
            <div>
              <h2 className="yd-h2">{t.control.title}</h2>
              <p className="yd-lead">{t.control.sub}</p>
            </div>
            <div className="yd-controls">
              {t.control.items.map((item, index) => (
                <div className="yd-control" key={item.title}>
                  <span className="yd-ico" style={{ background: "rgba(255,255,255,.1)", color: "#fff" }}>
                    {index === 0 ? <Bot size={18} aria-hidden /> : index === 1 ? <Hand size={18} aria-hidden /> : <Radio size={18} aria-hidden />}
                  </span>
                  <span className="yd-control__txt">
                    <strong>{item.title}</strong>
                    <small>{item.text}</small>
                  </span>
                  <span className="yd-control__val">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* --- K. Use cases ------------------------------------------------ */}
        <section className="yd-section">
          <div className="yd-shell">
            <div className="yd-section-head">
              <h2 className="yd-h2">{t.cases.title}</h2>
            </div>
            <div className="yd-cases">
              {t.cases.items.map((item, index) => (
                <article className="yd-case" key={item.title}>
                  <span className="yd-ico">
                    {index === 0 ? <UserRoundCheck size={19} aria-hidden /> : index === 1 ? <LineChart size={19} aria-hidden /> : <Headphones size={19} aria-hidden />}
                  </span>
                  <h3 style={{ marginTop: 14 }}>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* --- L. Agent catalog and roadmap ------------------------------- */}
        <section className="yd-section yd-section--tint" id="agents">
          <div className="yd-shell">
            <div className="yd-section-head">
              <h2 className="yd-h2">{t.catalog.title[0]}<br />{t.catalog.title[1]}</h2>
            </div>
            <div className="yd-catalog">
              <article className="yd-agent-feature">
                <span className="yd-pill yd-pill--live" style={{ alignSelf: "flex-start" }}>{t.catalog.featured.status}</span>
                <h3>{t.catalog.featured.name}</h3>
                <p>{t.catalog.featured.text}</p>
                <a className="yd-btn yd-btn--onblue" href={primaryHref} style={{ marginTop: 28 }}>
                  {primaryLabel} <ArrowRight size={16} aria-hidden />
                </a>
              </article>

              <div>
                <h3 style={{ fontSize: "0.8125rem", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 14, color: "var(--blue-ink)" }}>
                  {t.catalog.plannedLabel}
                </h3>
                <div className="yd-planned">
                  {t.catalog.planned.map((agent, index) => (
                    <article className="yd-planned__item" key={agent.name}>
                      <span className="yd-ico" style={{ height: 34, width: 34, background: "#eef0f5", color: "#525c75" }}>
                        {index === 0 ? <LineChart size={16} aria-hidden /> : index === 1 ? <Database size={16} aria-hidden /> : index === 2 ? <LayoutGrid size={16} aria-hidden /> : <Wallet size={16} aria-hidden />}
                      </span>
                      <strong>{agent.name}</strong>
                      <p>{agent.text}</p>
                      <span className="yd-pill yd-pill--soon">{t.catalog.soon}</span>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- M. Getting started ----------------------------------------- */}
        <section className="yd-section" id="getting-started">
          <div className="yd-shell">
            <div className="yd-section-head">
              <h2 className="yd-h2">{t.start.title}</h2>
              <p className="yd-lead">{t.start.sub}</p>
            </div>
            <div className="yd-steps">
              {t.start.steps.map((step, index) => (
                <article className="yd-step" key={step.title}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* --- N. Pricing and rollout ------------------------------------- */}
        <section className="yd-section yd-section--tint" id="pricing">
          <div className="yd-shell yd-pricing">
            <div>
              <span className="yd-eyebrow">{t.pricing.eyebrow}</span>
              <h2 className="yd-h2">{t.pricing.title}</h2>
              <p className="yd-lead">{t.pricing.lead}</p>
              <div className="yd-hero__cta" style={{ marginTop: 26 }}>
                <a className="yd-btn yd-btn--primary" href={primaryHref}>
                  {isAuthenticated ? primaryLabel : t.pricing.cta} <ArrowRight size={16} aria-hidden />
                </a>
                <a className="yd-btn yd-btn--secondary" href={contactHref}>{t.cta.rollout}</a>
              </div>
            </div>
            <div className="yd-factors">
              {t.pricing.factors.map((factor) => (
                <div className="yd-factor" key={factor.title}>
                  <strong>{factor.title}</strong>
                  <p>{factor.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* --- O. FAQ ------------------------------------------------------ */}
        <section className="yd-section" id="faq">
          <div className="yd-shell">
            <div className="yd-section-head" style={{ margin: "0 auto 36px", textAlign: "center" }}>
              <h2 className="yd-h2">{t.faq.title}</h2>
            </div>
            <div className="yd-faq">
              {t.faq.items.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}<Plus size={18} aria-hidden /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* --- P. Final CTA ------------------------------------------------ */}
        <section className="yd-section yd-final">
          <div className="yd-shell">
            <h2>{t.final.title[0]}<br />{t.final.title[1]}</h2>
            <p>{t.final.sub}</p>
            <div className="yd-final__cta">
              <a className="yd-btn yd-btn--onblue" href={primaryHref}>
                {primaryLabel} <ArrowRight size={17} aria-hidden />
              </a>
              <a className="yd-btn yd-btn--ghostblue" href={contactHref}>{t.cta.demo}</a>
            </div>
            <p className="yd-final__note">{t.final.note}</p>
          </div>
        </section>
      </main>

      {/* --- Q. Footer ---------------------------------------------------- */}
      <footer className="yd-footer">
        <div className="yd-shell">
          <div className="yd-footer__top">
            <div className="yd-footer__about">
              <BrandLockup size={30} invert />
              <p>{t.footer.tagline}</p>
            </div>
            <div>
              <h4>{t.footer.product}</h4>
              <ul>{t.footer.links.product.map(([label, href]) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
            </div>
            <div>
              <h4>{t.footer.agentsChannels}</h4>
              <ul>{t.footer.links.agents.map(([label, href]) => <li key={label}><a href={href}>{label}</a></li>)}</ul>
            </div>
            <div>
              <h4>{t.footer.company}</h4>
              <ul>{t.footer.links.company.map(([label, href]) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
            </div>
          </div>

          <div className="yd-footer__bottom">
            <small>© {year} YDeck. {t.footer.rights}</small>
            <div className="yd-footer__legal">
              <a href={localizedPath("/privacy", locale)}>Privacy</a>
              <a href={localizedPath("/terms", locale)}>Terms</a>
              <a href={localizedPath("/security", locale)}>Security</a>
              <a href={localizedPath("/data-deletion", locale)}>Data deletion</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
