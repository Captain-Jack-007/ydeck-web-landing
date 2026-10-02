"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight, Bot, Check, Laptop, Plug, Radio, Sparkles, TriangleAlert, Info,
} from "lucide-react";
import {
  Alert, Button, Card, CardHeader, EmptyState, Meter, SectionHeader, StatusPill,
} from "@/components/ui";
import { groupDevices, resolveAgentStatus } from "@/src/lib/agent-status";
import { resolveAttentionItems } from "@/src/lib/workspace-attention";
import { getDesktopConnectionSummary } from "@/src/lib/desktop-portal";
import { useAuth } from "@/src/providers/auth-provider";
import { useBilling } from "@/src/providers/billing-provider";
import { useDevices } from "@/src/providers/device-provider";
import { useSalesOperatorChannels } from "@/src/providers/sales-operator-channels-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatMetric(metric: string) {
  return metric.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
}

export function WorkspaceDashboard() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const { summary, status: billingStatus } = useBilling();
  const { devices, status: devicesStatus } = useDevices();
  const { connections, status: channelsStatus, error: channelsError, instagramEnabled } = useSalesOperatorChannels();

  const [greeting, setGreeting] = useState("Welcome back");
  useEffect(() => { setGreeting(greetingFor(new Date().getHours())); }, []);

  const desktop = getDesktopConnectionSummary(devices, devicesStatus);
  const grouped = groupDevices(devices);
  const agent = resolveAgentStatus({ channels: connections, status: channelsStatus, instagramEnabled });
  const attention = resolveAttentionItems({
    channels: connections, channelsStatus, channelsError, desktop, instagramEnabled, now: Date.now(),
  });

  const connectedChannels = connections.filter((c) => c.status === "connected").length;
  const firstName = user?.displayName?.trim().split(/\s+/)[0] ?? null;
  const usage = summary?.usage ?? [];
  const planName = summary?.subscription.planName ?? summary?.subscription.planKey
    ?? (billingStatus === "loading" ? "Loading" : "Unavailable");

  // Setup checklist, straight from the mock. Every step is a real check against
  // data we already have; the card disappears once they all pass.
  const hasPassword = (user?.authenticationMethods ?? []).includes("email_password");
  const steps = [
    { done: grouped.computerCount > 0, title: "Pair YDeck Desktop",
      text: grouped.computerCount > 0
        ? `${grouped.computerCount} computer${grouped.computerCount > 1 ? "s" : ""} paired`
        : "Install Desktop and pair it with this account.",
      href: "/settings/devices", action: "Pair" },
    { done: Boolean(user?.emailVerified), title: "Verify your email",
      text: "Needed for account recovery.", href: "/settings/security", action: "Verify" },
    { done: connections.length > 0, title: "Connect a customer channel",
      text: "Instagram business account. Sales Agent starts with replies off.",
      href: "/sales-operator/channels", action: "Connect" },
    { done: hasPassword, title: "Set a password",
      text: "A password is a backup sign-in if you joined with Google.",
      href: "/settings/security", action: "Set password" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const setupComplete = doneCount === steps.length;

  return (
    <>
      <div className="hm-head">
        <div>
          <h2>{firstName ? `${greeting}, ${firstName}` : greeting}</h2>
          <p>
            {connections.length === 0
              ? `Connect ${workspace?.name ?? "your workspace"} to put Sales Agent to work.`
              : "Sales Agent is handling connected channels. Your team can step in at any time."}
          </p>
        </div>
        <div className="hm-head__end">
          <Link className="ui-btn ui-btn--primary" href="/sales-operator/channels">
            <Plug aria-hidden size={16} /> Connect a channel
          </Link>
          <Link className="ui-btn ui-btn--secondary" href="/settings/devices">
            <Laptop aria-hidden size={16} /> Pair Desktop
          </Link>
          <Link className="ui-btn ui-btn--secondary" href="/agents">
            <Sparkles aria-hidden size={16} /> Browse agents
          </Link>
        </div>
      </div>

      {!setupComplete ? (
        <Card className="hm-setup">
          <CardHeader
            title="Finish setting up"
            sub={`${doneCount} of ${steps.length} done`}
            end={<span className="ui-mono hm-setup__pct">{Math.round((doneCount / steps.length) * 100)}%</span>}
          />
          <div className="hm-progress" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={steps.length} aria-label="Setup progress">
            <span style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ul className="hm-steps">
            {steps.map((step) => (
              <li key={step.title} data-done={step.done}>
                <span className="hm-steps__tick" aria-hidden>{step.done ? <Check size={14} /> : null}</span>
                <span className="hm-steps__txt">
                  <strong>{step.title}</strong>
                  <small>{step.text}</small>
                </span>
                {step.done ? (
                  <StatusPill tone="ok">Done</StatusPill>
                ) : (
                  <Link className="ui-btn ui-btn--secondary ui-btn--sm" href={step.href}>{step.action}</Link>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section className="hm-grid">
        <div className="hm-col">
          <SectionHeader title="Needs attention" />
          {attention.length === 0 ? (
            <Card><div className="hm-clear"><Check aria-hidden size={18} /> All clear. Nothing needs you right now.</div></Card>
          ) : (
            <div className="hm-attn">
              {attention.map((item) => (
                <Alert
                  key={item.id}
                  tone={item.tone === "warning" ? "warn" : "info"}
                  title={item.title}
                  action={<Link className="ui-btn ui-btn--secondary ui-btn--sm" href={item.href}>{item.actionLabel}</Link>}
                >
                  {item.description}
                </Alert>
              ))}
            </div>
          )}

          <SectionHeader title="Recent activity" />
          {/* No activity endpoint exists. An honest empty state is correct here;
              inventing runs or message counts is not. */}
          <EmptyState title="No activity yet">
            Once your agents start handling work, a record of what they did will appear here.
          </EmptyState>
        </div>

        <aside className="hm-col">
          <SectionHeader title="Sales Agent" />
          <Card>
            <CardHeader title="Sales Agent" end={<StatusPill tone={agent.tone}>{agent.label}</StatusPill>} />
            <dl className="hm-kv">
              <div><dt>Connected channels</dt><dd>{channelsStatus === "ready" ? connectedChannels : "—"}</dd></div>
              <div><dt>Automated replies</dt><dd>{connections.some((c) => c.automatedRepliesEnabled) ? "On" : "Off"}</dd></div>
            </dl>
            <Link className="ui-btn ui-btn--secondary ui-btn--sm hm-cta" href="/sales-operator/channels">
              Manage channels <ArrowRight aria-hidden size={14} />
            </Link>
          </Card>

          <SectionHeader title="YDeck Desktop" />
          <Card>
            <CardHeader
              title="YDeck Desktop"
              end={<StatusPill tone={grouped.computerCount > 0 ? "ok" : "idle"}>
                {grouped.computerCount > 0 ? "Connected" : "Not paired"}
              </StatusPill>}
            />
            <dl className="hm-kv">
              <div><dt>Computers</dt><dd>{grouped.computerCount}</dd></div>
              <div><dt>Pairings</dt><dd>{grouped.pairingCount}</dd></div>
            </dl>
            <Link className="ui-btn ui-btn--secondary ui-btn--sm hm-cta" href="/settings/devices">
              Manage devices <ArrowRight aria-hidden size={14} />
            </Link>
          </Card>

          <SectionHeader title="Plan and usage" />
          <Card>
            <CardHeader title={planName} sub="Current plan" />
            {usage.length > 0 ? (
              <div className="hm-meters">
                {usage.map((item) => (
                  <Meter key={item.metric} label={formatMetric(item.metric)} used={item.used} limit={item.limit} />
                ))}
              </div>
            ) : (
              <p className="hm-note">
                {billingStatus === "loading" ? "Loading usage…" : "No usage recorded for this billing period."}
              </p>
            )}
            <Link className="ui-btn ui-btn--secondary ui-btn--sm hm-cta" href="/settings/billing">
              Billing details <ArrowRight aria-hidden size={14} />
            </Link>
          </Card>
        </aside>
      </section>
    </>
  );
}
