import type { ReactNode } from "react";

/**
 * The single dominant heading for a console page, in the console's own style
 * (the same as Home's greeting): one per page.
 */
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
    <header className="page-h">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="end">{actions}</div> : null}
    </header>
  );
}

/** Secondary heading that introduces a group of cards or rows. */
export function SectionHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="sec-h">
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? <div className="end">{action}</div> : null}
    </div>
  );
}
