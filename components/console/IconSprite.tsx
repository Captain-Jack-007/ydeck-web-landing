import type { CSSProperties } from "react";

/**
 * The mock's icon sprite, copied from docs/redesign/ydeck-console.html.
 *
 * Ported rather than substituted with an icon library: the console is checked
 * against the mock with a pixel diff, and a different icon set moves enough
 * pixels on every screen to swamp the real differences. Drawing the same paths
 * means a diff reports layout, not icon choice.
 *
 * Rendered once per page, hidden; every icon is a <use> reference to it.
 */
export function IconSprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <symbol id="sym" viewBox="48 48 416 416">
          <g style={{ fill: "var(--tile-off)" }}><rect x="134" y="48" width="72" height="72" rx="16"/><rect x="220" y="48" width="72" height="72" rx="16"/><rect x="306" y="48" width="72" height="72" rx="16"/><rect x="48" y="134" width="72" height="72" rx="16"/><rect x="220" y="134" width="72" height="72" rx="16"/><rect x="392" y="134" width="72" height="72" rx="16"/><rect x="48" y="220" width="72" height="72" rx="16"/><rect x="134" y="220" width="72" height="72" rx="16"/><rect x="306" y="220" width="72" height="72" rx="16"/><rect x="392" y="220" width="72" height="72" rx="16"/><rect x="48" y="306" width="72" height="72" rx="16"/><rect x="134" y="306" width="72" height="72" rx="16"/><rect x="306" y="306" width="72" height="72" rx="16"/><rect x="392" y="306" width="72" height="72" rx="16"/><rect x="48" y="392" width="72" height="72" rx="16"/><rect x="134" y="392" width="72" height="72" rx="16"/><rect x="306" y="392" width="72" height="72" rx="16"/><rect x="392" y="392" width="72" height="72" rx="16"/></g>
          <g style={{ fill: "var(--mark-on)" }}><rect x="48" y="48" width="72" height="72" rx="16"/><rect x="392" y="48" width="72" height="72" rx="16"/><rect x="134" y="134" width="72" height="72" rx="16"/><rect x="306" y="134" width="72" height="72" rx="16"/><rect x="220" y="220" width="72" height="72" rx="16"/><rect x="220" y="306" width="72" height="72" rx="16"/><rect x="220" y="392" width="72" height="72" rx="16"/></g>
        </symbol>
        <symbol id="yw" viewBox="48 48 416 416"><g fill="currentColor"><rect x="48" y="48" width="72" height="72" rx="16"/><rect x="392" y="48" width="72" height="72" rx="16"/><rect x="134" y="134" width="72" height="72" rx="16"/><rect x="306" y="134" width="72" height="72" rx="16"/><rect x="220" y="220" width="72" height="72" rx="16"/><rect x="220" y="306" width="72" height="72" rx="16"/><rect x="220" y="392" width="72" height="72" rx="16"/></g></symbol>
        <symbol id="wm" viewBox="-12 -40 538 180"><clipPath id="ma"><rect x="-20" y="0" width="120" height="140"/></clipPath><clipPath id="mk"><rect x="400" y="-40" width="140" height="140"/></clipPath><g fill="none" stroke="currentColor" strokeWidth="22" strokeLinejoin="miter" strokeLinecap="butt"><path d="M2 -20 L48 82 M80 -20 L22 152" clipPath="url(#ma)"/><path d="M105 50 A39 39 0 1 0 183 50 A39 39 0 1 0 105 50 Z M183 -40 V100"/><path d="M219 50 H297 A39 39 0 1 0 287.88 75.07"/><path d="M401.88 24.93 A39 39 0 1 0 401.88 75.07"/><path d="M440 -40 V100 M512 -10 L444 62 M462 44 L520 112" clipPath="url(#mk)"/></g></symbol>
        <symbol id="i-home" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></g></symbol>
        <symbol id="i-mic" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></g></symbol>
        <symbol id="i-phone" viewBox="0 0 24 24"><path d="M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></symbol>
        <symbol id="i-wave" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></g></symbol>
        <symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></symbol>
        <symbol id="i-lead" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/></g></symbol>
        <symbol id="i-chan" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9 15a4 4 0 0 1 0-6M15 9a4 4 0 0 1 0 6M6 18a8.5 8.5 0 0 1 0-12M18 6a8.5 8.5 0 0 1 0 12"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></g></symbol>
        <symbol id="i-sliders" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></g></symbol>
        <symbol id="i-book" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7.5h8"/></g></symbol>
        <symbol id="i-desktop" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></g></symbol>
        <symbol id="i-laptop" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19l-2-4h-15z"/></g></symbol>
        <symbol id="i-agent" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12.5h.01M15 12.5h.01" strokeLinecap="round" strokeWidth="2.4"/></g></symbol>
        <symbol id="i-activity" viewBox="0 0 24 24"><path d="M3 12h4l2.5-6 5 12 2.5-6h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></symbol>
        <symbol id="i-members" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c.8-3.5 3.2-5 6-5s5.2 1.5 6 5M16 5.5a3.5 3.5 0 0 1 0 6.5M18.5 15c1.3.8 2.2 2.4 2.5 5"/></g></symbol>
        <symbol id="i-billing" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4" strokeLinecap="round"/></g></symbol>
        <symbol id="i-user" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></g></symbol>
        <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></symbol>
        <symbol id="i-trash" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></g></symbol>
        <symbol id="i-out" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/></g></symbol>
        <symbol id="i-globe" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/></g></symbol>
        <symbol id="i-search" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></g></symbol>
        <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></symbol>
        <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></symbol>
        <symbol id="i-chev" viewBox="0 0 24 24"><path d="m8 10 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></symbol>
        <symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h13M13 7l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></symbol>
        <symbol id="i-refresh" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 0 0-14-5L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4"/></g></symbol>
        <symbol id="i-folder" viewBox="0 0 24 24"><path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></symbol>
        <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></symbol>
        <symbol id="i-flow" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="4" width="6" height="5" rx="1.5"/><rect x="14.5" y="15" width="6" height="5" rx="1.5"/><path d="M6.5 9v3.5a2 2 0 0 0 2 2h9V15"/></g></symbol>
        <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></symbol>
        <symbol id="i-alert" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 3 2.5 20h19z" strokeLinejoin="round"/><path d="M12 10v4M12 17h.01" strokeWidth="2.2"/></g></symbol>
        <symbol id="i-info" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01" strokeWidth="2.2"/></g></symbol>
        <symbol id="i-clock" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></g></symbol>
        <symbol id="i-gear" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" strokeLinecap="round"/></g></symbol>
        <symbol id="i-ig" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></g></symbol>
        <symbol id="i-tg" viewBox="0 0 24 24"><path fill="currentColor" d="M21 4 2.8 11.1c-.9.4-.9 1.4 0 1.7l4.6 1.4 1.8 5.5c.2.7 1 .9 1.5.4l2.6-2.4 4.7 3.5c.7.5 1.6.1 1.8-.7L23 5.4C23.3 4.3 22.2 3.6 21 4Z"/></symbol>
        <symbol id="i-wa" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z"/></symbol>
        <symbol id="i-ms" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.1 7.1V22l2.9-1.6c1.2.3 2.5.5 3.9.5 5.6 0 10-4.1 10-9.4S17.6 2 12 2Z"/></symbol>
        <symbol id="i-person" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.5 3.5-5.5 7-5.5s6.2 2 7 5.5"/></g></symbol>
      </defs>
    </svg>
  );
}

/** One icon from the sprite. `size` matches the mock's .ic default of 18px. */
export function Icon({
  name,
  size,
  className = "ic",
  style,
}: {
  name: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={size ? { width: size, height: size, ...style } : style}
      aria-hidden
    >
      <use href={`#${name}`} />
    </svg>
  );
}
