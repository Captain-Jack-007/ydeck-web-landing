import { notFound } from "next/navigation";
import { AppShell } from "@/components/console/AppShell";
import { Card, EmptyState, NextTag, PageHeader } from "@/components/ui";
import { PREVIEW } from "@/components/console/nav";

/**
 * A screen that is designed but cannot be built yet.
 *
 * These exist so the navigation and layout of a planned section can be reviewed
 * before the data behind it exists. Two rules keep them honest:
 *
 *  - Nothing is fabricated. The screen states what it will show and what it
 *    needs from the API; it never renders example conversations or made-up
 *    counts that a reviewer might take for real.
 *  - They are unreachable in production. Without NEXT_PUBLIC_CONSOLE_PREVIEW
 *    the route 404s, so a link that escapes into a released build fails loudly
 *    here rather than showing an empty page that looks broken.
 */
export function PlannedScreen({
  title,
  description,
  needs,
  children,
}: {
  title: string;
  description: string;
  /** The API capability this screen is waiting on, in plain language. */
  needs: string;
  children?: React.ReactNode;
}) {
  if (!PREVIEW) {
    notFound();
  }

  return (
    <AppShell>
      <PageHeader title={<>{title} <NextTag /></>} description={description} />

      <div className="ui-alert ui-alert--info" role="status">
        <div className="ui-alert__body">
          <strong>Planned screen</strong>
          <span>
            This is the layout only, shown because the console preview flag is on. {needs} Nothing on
            this page is example data.
          </span>
        </div>
      </div>

      <Card>
        <EmptyState title="Nothing to show yet">{needs}</EmptyState>
      </Card>

      {children}
    </AppShell>
  );
}
