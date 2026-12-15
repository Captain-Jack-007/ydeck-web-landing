"use client";

import { Logo } from "@/components/ui/Logo";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  X,
} from "lucide-react";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { getHumanErrorMessage } from "@/src/api/client";
import { AppShell } from "@/components/console/AppShell";
import {
  Alert as UiAlert,
  Button as UiButton,
  Card as UiCard,
  CardHeader as UiCardHeader,
  EmptyState as UiEmptyState,
  ErrorDetails as UiErrorDetails,
  PageHeader as UiPageHeader,
  Skeleton as UiSkeleton,
  StatusPill,
  type Tone,
} from "@/components/ui";

/**
 * Every primitive below renders the design system in @/components/ui.
 *
 * Settings grew its own `account-*` component set, which is why Settings,
 * Sales Agent and Workspace read as three products: identical concepts had
 * three different shapes. These wrappers keep the call signatures the pages
 * already use, so the surfaces converge without rewriting eight pages, and
 * there is exactly one implementation of a button, a card and a pill again.
 */
export function Button({
  children,
  loading,
  loadingLabel,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingLabel?: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  const { t } = useI18n();
  return (
    <UiButton {...props} variant={variant} loading={loading} loadingLabel={loadingLabel ?? t("ui.button.working")}>
      {children}
    </UiButton>
  );
}

export function TextInput({
  label,
  hint,
  error,
  trailing,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string | null;
  trailing?: ReactNode;
}) {
  const { className, ...rest } = props;
  return (
    <label className="ui-field">
      <span>{label}</span>
      {trailing ? (
        <span className="ui-field__control">
          <input className={className} {...rest} />
          {trailing}
        </span>
      ) : (
        <input className={className} {...rest} />
      )}
      {hint ? <small>{hint}</small> : null}
      {error ? <strong role="alert">{error}</strong> : null}
    </label>
  );
}

/**
 * The eye button inside a password field. It is a separate button (never a
 * submit), its name says what pressing it will do, and `aria-pressed` says
 * whether the password is shown now, so a screen reader hears both.
 */
export function PasswordVisibilityToggle({
  visible,
  onToggle,
  controls,
}: {
  visible: boolean;
  onToggle: () => void;
  /** The id of the input it shows or hides. */
  controls?: string;
}) {
  const { t } = useI18n();
  const label = visible ? t("auth.password.hide") : t("auth.password.show");
  const Icon = visible ? EyeOff : Eye;
  return (
    <button
      className="ui-field__toggle"
      type="button"
      aria-label={label}
      aria-pressed={visible}
      aria-controls={controls}
      title={label}
      onClick={onToggle}
    >
      <Icon aria-hidden size={17} />
    </button>
  );
}

/**
 * A password field with its own show/hide button. The field starts hidden on
 * every visit; what someone types is only shown while they ask for it.
 */
export function PasswordInput({
  trailing,
  id,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: string; hint?: string; error?: string | null; trailing?: ReactNode }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  return (
    <TextInput
      {...props}
      id={inputId}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <>
          {trailing}
          <PasswordVisibilityToggle visible={visible} controls={inputId} onToggle={() => setVisible((shown) => !shown)} />
        </>
      }
    />
  );
}

export function SelectInput({
  label,
  children,
  hint,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  const { className, ...rest } = props;
  return (
    <label className="ui-field">
      <span>{label}</span>
      <select className={className} {...rest}>
        {children}
      </select>
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const mapped = tone === "danger" ? "crit" : tone === "warning" ? "warn" : tone === "success" ? "ok" : "info";

  // A request ID belongs behind a disclosure, not in the sentence a person has
  // to read to understand what went wrong.
  const requestIdMatch = typeof children === "string"
    ? children.match(/^(.*?)(?:\s+Request ID:\s+([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)\.?)$/)
    : null;

  return (
    <UiAlert tone={mapped} title={title}>
      {requestIdMatch ? (
        <>
          <span>{requestIdMatch[1]}</span>
          <details className="ui-details">
            <summary>{t("ui.alert.technicalDetails")}</summary>
            <small>{t("ui.alert.requestId", { id: requestIdMatch[2] })}</small>
          </details>
        </>
      ) : children}
    </UiAlert>
  );
}

/**
 * Pages pass free-form tone strings ("success", "pending", "revoked", a raw
 * status from the API). They collapse to the five the design system has, so a
 * new status string cannot silently introduce a sixth colour.
 */
const BADGE_TONES: Record<string, Tone> = {
  success: "ok", ok: "ok", active: "ok", connected: "ok", verified: "ok", paid: "ok",
  warning: "warn", warn: "warn", pending: "warn", expiring: "warn", paused: "warn", past_due: "warn",
  danger: "crit", crit: "crit", error: "crit", failed: "crit", blocked: "crit", revoked: "crit",
  info: "info", accent: "info",
  neutral: "idle", idle: "idle", inactive: "idle", unknown: "idle",
};

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: string }) {
  return <StatusPill tone={BADGE_TONES[tone.toLowerCase()] ?? "idle"}>{children}</StatusPill>;
}

export function SkeletonBlock({ rows = 3 }: { rows?: number }) {
  return <UiSkeleton rows={rows} />;
}

export function ErrorDetails({
  requestId,
  category,
  timestamp,
}: {
  requestId: string | null;
  category: string;
  timestamp: string;
}) {
  return <UiErrorDetails requestId={requestId} code={category} timestamp={timestamp} />;
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return <UiEmptyState icon={icon} title={title} action={action}>{children}</UiEmptyState>;
}

function BrandMark({ invert = false }: { invert?: boolean }) {
  // The lockup already contains the vector wordmark, so no text accompanies it.
  return <Logo size={30} invert={invert} />;
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="auth-page">
      <section className="auth-layout" aria-labelledby="auth-title">
        <aside className="auth-visual" aria-label="YDeck account platform">
          <Link className="auth-brand auth-brand--inverse" href="/" aria-label="YDeck home">
            <BrandMark invert />
          </Link>
          <div className="auth-visual__copy">
            <h2>Your YDeck workspace, ready when you are.</h2>
            <p>
              Manage your workspace and connect authorized YDeck Desktop devices from one account.
            </p>
          </div>
        </aside>

        <div className="auth-form-column">
          <section className="auth-card" aria-labelledby="auth-title">
            <Link className="auth-brand auth-brand--compact" href="/" aria-label="YDeck home">
              <BrandMark />
            </Link>
            {/* No "ACCOUNT ACCESS" eyebrow: the heading already says what the
                screen is, and an uppercase label above every one of them is
                scaffolding rather than information. */}
            <div className="auth-card__heading">
              <h1 id="auth-title">{title}</h1>
              <p>{subtitle}</p>
            </div>
            {children}
            {footer ? <div className="auth-footer">{footer}</div> : null}
          </section>
        </div>
      </section>
    </main>
  );
}

export function SettingsShell({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}

/**
 * The scope eyebrow and the large icon are gone: the shell's top bar already
 * shows the section and the page title, so repeating them here was the
 * duplicated chrome the redesign set out to remove.
 */
export function SettingsHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  scope?: "Personal" | "Desktop" | "Workspace" | "Account";
}) {
  return <UiPageHeader title={title} description={description} actions={action} />;
}

export function Panel({
  children,
  title,
  description,
  action,
  className,
}: {
  children: ReactNode;
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <UiCard className={className}>
      {title || description ? <UiCardHeader title={title} sub={description} end={action} /> : null}
      {children}
    </UiCard>
  );
}

export function SettingsRow({
  icon,
  label,
  value,
  detail,
  status,
  action,
  className,
}: {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  status?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={["ui-row", className].filter(Boolean).join(" ")}>
      {icon ? <span className="ui-row__icon" aria-hidden>{icon}</span> : null}
      <div className="ui-row__body">
        <span className="ui-row__label">{label}</span>
        <strong>{value}</strong>
        {detail ? <small>{detail}</small> : null}
      </div>
      {status || action ? (
        <div className="ui-row__end">{status}{action}</div>
      ) : null}
    </div>
  );
}

export function RecoveryState({
  title,
  description,
  message,
  requestId,
  category,
  timestamp,
  onRetry,
}: {
  title: string;
  description: string;
  message: string;
  requestId: string | null;
  category: string;
  timestamp: string;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  const safeMessage = message.replace(/\s+Request ID:\s+[A-Za-z0-9_.-]+\.?$/, "");

  return (
    <section className="settings-recovery" aria-labelledby="settings-recovery-title">
      <span className="settings-recovery__icon"><AlertCircle aria-hidden size={20} /></span>
      <div className="settings-recovery__body">
        <h2 id="settings-recovery-title">{title}</h2>
        <p>{description}</p>
        <div className="settings-recovery__message" role="alert">{safeMessage}</div>
        <div className="settings-recovery__footer">
          <Button type="button" variant="secondary" onClick={onRetry}>{t("ui.recovery.retry")}</Button>
          <ErrorDetails requestId={requestId} category={category} timestamp={timestamp} />
        </div>
      </div>
    </section>
  );
}

export function WorkspaceRequiredState({
  title,
  description,
}: {
  title?: string;
  description?: string;
}) {
  const { t } = useI18n();
  const { workspaces, selectWorkspace, createWorkspace, refreshWorkspace, status, error } = useWorkspace();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleCreateWorkspace() {
    const name = workspaceName.trim();
    if (name.length < 2) {
      setActionError(t("ui.workspaceRequired.nameTooShort"));
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await createWorkspace({ name });
      setCreateDialogOpen(false);
      setWorkspaceName("");
    } catch (error) {
      setActionError(getHumanErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (status === "loading" || status === "idle") {
    return (
      <section className="workspace-required" aria-live="polite" aria-busy="true">
        <div className="workspace-required__icon" aria-hidden>
          <Loader2 className="ui-spin" size={22} />
        </div>
        <div>
          <h2>{t("ui.workspaceRequired.loading.title")}</h2>
          <p>{t("ui.workspaceRequired.loading.text")}</p>
          <SkeletonBlock rows={3} />
        </div>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="workspace-required" aria-live="polite">
        <div className="workspace-required__icon" aria-hidden>
          <AlertCircle size={22} />
        </div>
        <div>
          <h2>{t("ui.workspaceRequired.error.title")}</h2>
          <p>{t("ui.workspaceRequired.error.text")}</p>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <div className="account-actions">
            <Button type="button" variant="secondary" onClick={() => void refreshWorkspace()}>
              {t("ui.workspaceRequired.error.retry")}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="workspace-required" aria-live="polite">
        <div className="workspace-required__icon" aria-hidden>
          <Building2 size={22} />
        </div>
        <div>
          <h2>{title ?? t("ui.workspaceRequired.title")}</h2>
          <p>{description ?? t("ui.workspaceRequired.text")}</p>
          <div className="workspace-required__features" aria-label={t("ui.workspaceRequired.features.label")}>
            <span>{t("ui.workspaceRequired.features.subscription")}</span>
            <span>{t("ui.workspaceRequired.features.limits")}</span>
            <span>{t("ui.workspaceRequired.features.invoices")}</span>
          </div>
          <div className="account-actions">
            <Button type="button" onClick={() => setCreateDialogOpen(true)}>
              {t("ui.workspaceRequired.create")}
            </Button>
            {workspaces[0] ? (
              <Button type="button" variant="secondary" onClick={() => void selectWorkspace(workspaces[0].id)}>
                {t("ui.workspaceRequired.use", { name: workspaces[0].name })}
              </Button>
            ) : null}
          </div>
        </div>
      </section>
      <ConfirmationDialog
        open={createDialogOpen}
        title={t("ui.workspaceRequired.dialog.title")}
        description={t("ui.workspaceRequired.dialog.text")}
        confirmLabel={t("ui.workspaceRequired.create")}
        confirmVariant="primary"
        loading={busy}
        disabled={workspaceName.trim().length < 2}
        onCancel={() => {
          setCreateDialogOpen(false);
          setActionError(null);
        }}
        onConfirm={() => void handleCreateWorkspace()}
      >
        <div className="account-form">
          {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
          <TextInput
            label={t("ui.workspaceRequired.dialog.nameLabel")}
            autoFocus
            value={workspaceName}
            maxLength={80}
            onChange={(event) => setWorkspaceName(event.target.value)}
            placeholder={t("ui.workspaceRequired.dialog.namePlaceholder")}
          />
        </div>
      </ConfirmationDialog>
    </>
  );
}

export function StatusSummary({ children }: { children: ReactNode }) {
  return <div className="ui-rows">{children}</div>;
}

export function StatusItem({
  label,
  value,
  detail,
  tone = "neutral",
  icon,
  statusLabel,
  action,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: string;
  icon?: ReactNode;
  statusLabel?: ReactNode;
  action?: ReactNode;
}) {
  const mapped = BADGE_TONES[tone.toLowerCase()] ?? "idle";
  return (
    <SettingsRow
      icon={icon ? <span className={`ui-row__icon--${mapped}`}>{icon}</span> : undefined}
      label={label}
      value={value}
      detail={detail}
      status={statusLabel ? <StatusPill tone={mapped}>{statusLabel}</StatusPill> : undefined}
      action={action}
    />
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = "danger",
  loading,
  disabled,
  children,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    window.requestAnimationFrame(() => {
      const preferred = dialogRef.current?.querySelector<HTMLElement>("[autofocus]");
      const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(focusableSelector);
      (preferred ?? firstFocusable ?? dialogRef.current)?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) {
        return;
      }
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [onCancel, open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="ui-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="ui-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
      >
        <button className="ui-dialog__close" type="button" onClick={onCancel} aria-label={t("ui.dialog.close")}>
          <X aria-hidden size={17} />
        </button>
        <div className="ui-dialog__heading">
          <h2 id={titleId}>{title}</h2>
          <p id={descriptionId}>{description}</p>
        </div>
        {children ? <div className="ui-dialog__body">{children}</div> : null}
        <div className="ui-dialog__actions">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
            {t("common.cancel")}
          </Button>
          <Button type="button" variant={confirmVariant} loading={loading} disabled={disabled} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </section>
    </div>
  );
}

export function DangerZone({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <details className="ui-danger">
      <summary>
        <span>
          <strong>{title}</strong>
          <small>{description}</small>
        </span>
        <ArrowRight aria-hidden size={17} />
      </summary>
      <div className="ui-danger__body">{children}</div>
    </details>
  );
}
