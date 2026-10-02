"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Check, CheckCircle2, ChevronRight, Info, Loader2, TriangleAlert, X } from "lucide-react";

/**
 * YDeck console design system.
 *
 * One home for the primitives the console repeats. Every value comes from the
 * token layer — no component here contains a literal colour, so dark mode and
 * any future rebrand are a token change only.
 *
 * Replaces the duplicates catalogued in ui-inventory/components.md: status pill
 * x4, empty state x3, page title x4, loading x5, button x2.
 */

/* --- Button ------------------------------------------------------------- */

export type ButtonVariant = "primary" | "secondary" | "danger" | "danger-solid" | "ghost";

export function Button({
  children,
  variant = "primary",
  size,
  loading = false,
  loadingLabel = "Working…",
  icon,
  disabledReason,
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm";
  loading?: boolean;
  loadingLabel?: ReactNode;
  icon?: ReactNode;
  /** Why the control is unavailable. Surfaced as a title so the reason is
   *  never invisible — a disabled button with no explanation is a dead end. */
  disabledReason?: string;
}) {
  const disabled = rest.disabled || loading;
  return (
    <button
      {...rest}
      disabled={disabled}
      aria-busy={loading || undefined}
      title={disabled && disabledReason ? disabledReason : rest.title}
      className={["ui-btn", `ui-btn--${variant}`, size === "sm" ? "ui-btn--sm" : null, className]
        .filter(Boolean)
        .join(" ")}
    >
      {loading ? (
        <>
          <Loader2 aria-hidden className="ui-spin" size={16} />
          <span aria-live="polite">{loadingLabel}</span>
        </>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
}

/* --- StatusPill ---------------------------------------------------------- */

/** Fixed enum — no free-form tone strings, which is how the old StatusBadge
 *  ended up with untracked variants across screens. */
export type Tone = "ok" | "warn" | "crit" | "idle" | "info";

export function StatusPill({ tone = "idle", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`ui-pill ui-pill--${tone}`}>
      <span className="ui-pill__dot" aria-hidden />
      {children}
    </span>
  );
}

/** Dashed marker for a planned feature. Never implies availability. */
export function NextTag({ children = "Next" }: { children?: ReactNode }) {
  return <span className="ui-next">{children}</span>;
}

/* --- Card ---------------------------------------------------------------- */

export function Card({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  return <Tag className={["ui-card", className].filter(Boolean).join(" ")}>{children}</Tag>;
}

export function CardHeader({ title, sub, end }: { title: ReactNode; sub?: ReactNode; end?: ReactNode }) {
  return (
    <header className="ui-card__head">
      <div>
        <h3>{title}</h3>
        {sub ? <p>{sub}</p> : null}
      </div>
      {end ? <div className="ui-card__end">{end}</div> : null}
    </header>
  );
}

/* --- Headers -------------------------------------------------------------- */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="ui-page-head">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="ui-page-head__actions">{actions}</div> : null}
    </header>
  );
}

export function SectionHeader({ title, tag, end }: { title: ReactNode; tag?: ReactNode; end?: ReactNode }) {
  return (
    <div className="ui-section-head">
      <h2>
        {title}
        {tag}
      </h2>
      {end ? <div>{end}</div> : null}
    </div>
  );
}

/* --- Tabs ----------------------------------------------------------------- */

/** Route-based tabs: each tab is a real URL, so the browser back button and
 *  deep links keep working. */
export function Tabs({
  items,
  current,
  label,
}: {
  items: { href: string; label: string }[];
  current: string;
  label: string;
}) {
  return (
    <nav className="ui-tabs" aria-label={label}>
      {items.map((item) => {
        const active = current === item.href;
        return (
          <a key={item.href} href={item.href} className="ui-tab" aria-current={active ? "page" : undefined}>
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

/* --- Feedback surfaces ---------------------------------------------------- */

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="ui-empty">
      {icon ? <span className="ui-empty__icon" aria-hidden>{icon}</span> : null}
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action ? <div className="ui-empty__action">{action}</div> : null}
    </div>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
  action,
}: {
  tone?: "info" | "ok" | "warn" | "crit";
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const Icon = tone === "crit" ? AlertCircle : tone === "warn" ? TriangleAlert : tone === "ok" ? CheckCircle2 : Info;
  return (
    <div className={`ui-alert ui-alert--${tone}`} role={tone === "crit" ? "alert" : "status"}>
      <Icon aria-hidden size={17} className="ui-alert__icon" />
      <div className="ui-alert__body">
        {title ? <strong>{title}</strong> : null}
        {children ? <span>{children}</span> : null}
      </div>
      {action ? <div className="ui-alert__action">{action}</div> : null}
    </div>
  );
}

/** The single error-detail pattern. Always collapsed: system identifiers are
 *  for support, never the first thing a user reads. */
export function ErrorDetails({
  requestId,
  code,
  timestamp,
}: {
  requestId?: string | null;
  code?: string | null;
  timestamp?: string;
}) {
  return (
    <details className="ui-details">
      <summary>Technical details</summary>
      <dl>
        <div><dt>Request ID</dt><dd className="ui-mono">{requestId ?? "Not provided"}</dd></div>
        <div><dt>Error code</dt><dd className="ui-mono">{code ?? "Unknown"}</dd></div>
        <div><dt>Time</dt><dd className="ui-mono">{timestamp ?? new Date().toISOString()}</dd></div>
      </dl>
    </details>
  );
}

/* --- Data display --------------------------------------------------------- */

export function Meter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null;
}) {
  const hasLimit = typeof limit === "number" && limit > 0;
  const pct = hasLimit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const near = hasLimit && pct >= 90;
  return (
    <div className="ui-meter">
      <div className="ui-meter__top">
        <span>{label}</span>
        <strong className="ui-mono">
          {used}
          {hasLimit ? ` / ${limit}` : ""}
        </strong>
      </div>
      <div
        className="ui-meter__track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={used}
        aria-valuemin={0}
        {...(hasLimit ? { "aria-valuemax": limit } : {})}
      >
        <span className={`ui-meter__fill${near ? " is-near" : ""}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function KeyValue({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="ui-kv">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Avatar({ name, src, size = 34 }: { name?: string | null; src?: string | null; size?: number }) {
  const initial = (name?.trim()?.[0] ?? "?").toUpperCase();
  return (
    <span className="ui-avatar" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden>
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : initial}
    </span>
  );
}

/** Wraps a table so wide data scrolls inside its own box rather than pushing
 *  the page sideways on small screens. */
export function DataTable({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="ui-table-wrap" role="region" aria-label={label} tabIndex={0}>
      <table className="ui-table">{children}</table>
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="ui-skeleton" aria-label="Loading" role="status">
      {Array.from({ length: rows }, (_, i) => <span key={i} />)}
    </div>
  );
}

/* --- Controls ------------------------------------------------------------- */

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  disabledReason,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: ReactNode;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const id = useId();
  return (
    <div className="ui-switch">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        title={disabled && disabledReason ? disabledReason : undefined}
        onClick={() => onChange(!checked)}
        className="ui-switch__control"
      >
        <span className="ui-switch__thumb" aria-hidden />
      </button>
      <label className="ui-switch__text" htmlFor={id}>
        <strong>{label}</strong>
        {description ? <small>{description}</small> : null}
      </label>
    </div>
  );
}

/* --- Dialog --------------------------------------------------------------- */

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "crit",
  confirmWord,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "crit" | "info";
  /** When set, the user must type this word before confirming. */
  confirmWord?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      setTyped("");
      return;
    }
    const node = ref.current;
    const selector = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    window.requestAnimationFrame(() => node?.querySelector<HTMLElement>(selector)?.focus());

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCancel();
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(selector));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onCancel]);

  if (!open) return null;

  const ready = !confirmWord || typed.trim().toUpperCase() === confirmWord.toUpperCase();

  return (
    <div className="ui-backdrop" role="presentation" onMouseDown={onCancel}>
      <div
        ref={ref}
        className="ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        {children ? <div className="ui-dialog__body">{children}</div> : null}
        {confirmWord ? (
          <label className="ui-dialog__confirm">
            <span>Type {confirmWord} to continue</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
        ) : null}
        <div className="ui-dialog__actions">
          <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
          <Button
            variant={tone === "crit" ? "danger-solid" : "primary"}
            disabled={!ready}
            loading={busy}
            disabledReason={ready ? undefined : `Type ${confirmWord} to continue`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* --- Toast ---------------------------------------------------------------- */

export function Toast({
  message,
  tone = "ok",
  onDismiss,
}: {
  message: ReactNode;
  tone?: Tone;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div className="ui-toast-wrap" role="status" aria-live="polite">
      <div className={`ui-toast ui-toast--${tone}`}>
        {tone === "ok" ? <Check aria-hidden size={16} /> : <Info aria-hidden size={16} />}
        <span>{message}</span>
        {onDismiss ? (
          <button type="button" onClick={onDismiss} aria-label="Dismiss">
            <X aria-hidden size={15} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export { ChevronRight };
