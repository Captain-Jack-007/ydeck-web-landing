"use client";

/**
 * Design-system gallery. Development aid only — not linked from the product and
 * excluded from the production build by the NEXT_PUBLIC_CONSOLE_PREVIEW guard,
 * so it can never appear to a customer.
 */

import { useState } from "react";
import { notFound } from "next/navigation";
import { Database, Plug } from "lucide-react";
import {
  Alert, Avatar, Button, Card, CardHeader, ConfirmDialog, DataTable, EmptyState,
  ErrorDetails, KeyValue, Meter, NextTag, PageHeader, SectionHeader, Skeleton,
  StatusPill, Switch, Tabs, Toast,
} from "@/components/ui";
import { Logo } from "@/components/ui/Logo";

export default function GalleryPage() {
  // Never reachable in a normal build: the gallery exists for design review only.
  if (process.env.NEXT_PUBLIC_CONSOLE_PREVIEW !== "1") {
    notFound();
  }

  const [on, setOn] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [toast, setToast] = useState<string | null>("Channel paused");


  return (
    <main style={{ background: "var(--yd-bg)", minHeight: "100dvh", padding: 32 }}>
      <div style={{ margin: "0 auto", maxWidth: 1000, display: "grid", gap: 28 }}>
        <Logo size={48} />
        <PageHeader
          title="Design system"
          description="Every component resolves from the token layer, so light and dark are the same markup."
          actions={<><Button variant="secondary" size="sm">Secondary</Button><Button size="sm" icon={<Plug size={15} />}>Primary</Button></>}
        />

        <Card>
          <CardHeader title="Buttons" sub="Five variants, plus loading and disabled" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="danger-solid">Danger solid</Button>
            <Button variant="ghost">Ghost</Button>
            <Button loading>Saving</Button>
            <Button disabled disabledReason="Instagram isn't enabled for this workspace yet">Disabled</Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Status" sub="Fixed tone enum; the word carries the meaning, the dot reinforces it" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <StatusPill tone="ok">On shift</StatusPill>
            <StatusPill tone="warn">Expiring</StatusPill>
            <StatusPill tone="crit">Not receiving</StatusPill>
            <StatusPill tone="idle">Paused</StatusPill>
            <StatusPill tone="info">Beta</StatusPill>
            <NextTag />
          </div>
        </Card>

        <Card>
          <CardHeader title="Alerts" />
          <div style={{ display: "grid", gap: 10 }}>
            <Alert tone="info" title="You can view channels">Ask an admin for channel-management access.</Alert>
            <Alert tone="warn" title="Authorization expires in 5 days" action={<Button size="sm" variant="secondary">Refresh</Button>}>Refresh it so message handling continues.</Alert>
            <Alert tone="crit" title="We couldn't load your connected channels">Your existing connections haven't been changed.</Alert>
            <ErrorDetails requestId="19831c01-eed1-4ed7-99e7-951973ecddbd" code="channel_fetch_failed" timestamp="2026-10-01T01:51:42.947Z" />
          </div>
        </Card>

        <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
          <Card>
            <CardHeader title="Meters" />
            <div style={{ display: "grid", gap: 16 }}>
              <Meter label="Monthly slides" used={12} limit={50} />
              <Meter label="Team members" used={29} limit={30} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Switch" />
            <Switch checked={on} onChange={setOn} label="Automated replies" description="Sales Agent replies without waiting for a person." />
          </Card>
        </div>

        <Card>
          <CardHeader title="Tabs" />
          <Tabs label="Billing" current="#plan" items={[{href:"#plan",label:"Plan & usage"},{href:"#plans",label:"Change plan"},{href:"#invoices",label:"Invoices"}]} />
          <DataTable label="Members">
            <thead><tr><th>Member</th><th>Role</th><th>Status</th></tr></thead>
            <tbody>
              <tr><td style={{display:"flex",alignItems:"center",gap:10}}><Avatar name="A" /> Ariana Vale</td><td>Owner</td><td><StatusPill tone="ok">Active</StatusPill></td></tr>
              <tr><td style={{display:"flex",alignItems:"center",gap:10}}><Avatar name="J" /> Jonas Pak</td><td>Member</td><td><StatusPill tone="idle">Invited</StatusPill></td></tr>
            </tbody>
          </DataTable>
        </Card>

        <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
          <Card>
            <SectionHeader title="Loading" />
            <Skeleton rows={4} />
          </Card>
          <Card>
            <SectionHeader title="Key / value" />
            <dl style={{ display: "grid", gap: 12, margin: 0 }}>
              <KeyValue label="Last message in">2 min ago</KeyValue>
              <KeyValue label="Connected">1 Sep 2026</KeyValue>
            </dl>
          </Card>
        </div>

        <EmptyState
          icon={<Database size={20} />}
          title="Nothing to supervise yet"
          action={<Button onClick={() => setDialog(true)}>Open confirm dialog</Button>}
        >
          Connect a channel and the Sales Agent will start handling conversations here.
        </EmptyState>

        <ConfirmDialog
          open={dialog}
          title="Disconnect this channel?"
          confirmLabel="Disconnect"
          confirmWord="REVOKE"
          onCancel={() => setDialog(false)}
          onConfirm={() => { setDialog(false); setToast("Channel disconnected"); }}
        >
          Sales Agent will stop handling conversations on this account. Message history is not deleted.
        </ConfirmDialog>

        <Toast message={toast} onDismiss={() => setToast(null)} />
      </div>
    </main>
  );
}
