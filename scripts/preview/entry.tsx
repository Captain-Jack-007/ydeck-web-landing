/**
 * Static preview of the signed-in console, with sample data.
 *
 * DEVELOPMENT ONLY. This is never part of the Next build or the production
 * site: scripts/preview/build.ts bundles it into tmp/console-preview, a folder
 * that opens in any browser. Every /api/v1 request is answered here from
 * tests/visual/fixtures, in the page, so no account, server or network is
 * involved and nothing can be written anywhere.
 *
 * The real providers, shell and pages render; only next/link and
 * next/navigation are swapped for hash-based stand-ins (see stubs/).
 */
import { createRoot } from "react-dom/client";
import { useEffect, useState, type ReactNode } from "react";
import * as fx from "../../tests/visual/fixtures";
import { AppProviders } from "@/src/providers/app-providers";
import { FeatureProvider } from "@/src/providers/features-provider";
import { AppShell } from "@/components/console/AppShell";
import { HomeView } from "@/components/workspace/HomeView";
import { SalesOperatorShell } from "@/components/sales-operator/SalesOperatorShell";
import { SalesWorkflowView } from "@/components/sales-operator/SalesWorkflowView";
import { AgentSetupView } from "@/components/sales-operator/AgentSetupView";
import { AgentsPage } from "@/components/console/AgentsPage";
import ChannelsRoute from "@/app/sales-operator/channels/page";
import MembersRoute from "@/app/settings/access/page";
import BillingRoute from "@/app/settings/billing/page";
import { usePathname, navigate } from "./stubs/next-navigation";

declare const PREVIEW_FEATURES: Record<string, boolean>;

/* --- A sandboxed frame may refuse cookies and storage: keep both in memory. */
let cookieJar = "ydeck_csrf=preview";
try { Object.defineProperty(document, "cookie", { configurable: true, get: () => cookieJar, set: (v: string) => { cookieJar = `${cookieJar}; ${String(v).split(";")[0]}`; } }); } catch { /* keep the real one */ }
try { window.localStorage.getItem("x"); } catch {
  const mem = new Map<string, string>();
  const shim = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
  Object.defineProperty(window, "localStorage", { configurable: true, value: shim });
  Object.defineProperty(window, "sessionStorage", { configurable: true, value: shim });
}

/* --- Sample data. ----------------------------------------------------------- */
const t3 = (en: string) => ({ en, ru: en, uz: en });
const WORKFLOW = {
  packageId: "ydeck.sales-operator",
  version: "0.4.0",
  surface: {
    kind: "tool",
    defaultSection: "workflow",
    sections: [
      { id: "workflow", icon: "workflow", title: t3("Workflow") },
      { id: "channels", icon: "channel", title: t3("Channels") },
      { id: "setup", icon: "setup", title: t3("Setup") },
      { id: "leads", icon: "lead", title: t3("Leads") },
    ],
  },
  workflow: {
    schemaVersion: 1,
    steps: [
      { id: "connect_channel", kind: "setup", section: "channels", check: "channel_connected", title: t3("Connect a channel") },
      { id: "learn_business", kind: "setup", section: "setup", check: "learning_done", title: t3("Teach the agent your business") },
      { id: "confirm_prices", kind: "setup", section: "setup", check: "money_facts_confirmed", title: t3("Confirm prices and payment terms") },
      { id: "test_agent", kind: "setup", section: "setup", check: "tested", title: t3("Test a conversation") },
      { id: "new", kind: "stage", section: "leads", statuses: ["new"], title: t3("New") },
      { id: "qualified", kind: "stage", section: "leads", statuses: ["qualified"], title: t3("Qualified") },
      { id: "negotiating", kind: "stage", section: "leads", statuses: ["negotiating"], title: t3("Negotiating") },
      { id: "won", kind: "stage", section: "leads", statuses: ["converted"], outcome: "won", title: t3("Won") },
      { id: "lost", kind: "stage", section: "leads", statuses: ["lost"], outcome: "lost", title: t3("Lost") },
    ],
  },
  progress: {
    phase: "setup", current: "confirm_prices", setupDone: 2, setupTotal: 4, openItems: 17,
    steps: [
      { id: "connect_channel", kind: "setup", section: "channels", state: "done" },
      { id: "learn_business", kind: "setup", section: "setup", state: "done" },
      { id: "confirm_prices", kind: "setup", section: "setup", state: "current" },
      { id: "test_agent", kind: "setup", section: "setup", state: "todo" },
      { id: "new", kind: "stage", section: "leads", count: 9, outcome: null },
      { id: "qualified", kind: "stage", section: "leads", count: 5, outcome: null },
      { id: "negotiating", kind: "stage", section: "leads", count: 3, outcome: null },
      { id: "won", kind: "stage", section: "leads", count: 6, outcome: "won" },
      { id: "lost", kind: "stage", section: "leads", count: 2, outcome: "lost" },
    ],
  },
  attention: { needsAttention: 3, activeHandoffs: 1, followUpsWaiting: 2 },
  runtime: { status: "running", autoReplyEnabled: true },
};

/* Company knowledge and settings: a small furniture shop, sample text only. */
const AGO = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const texts = (en: string) => ({ en, ru: en, "uz-Latn": en, "uz-Cyrl": en });
const SOURCES = [
  ["src_1", "Instagram profile", "instagram", "ready", "approved", "active", 2],
  ["src_2", "Price list", "file", "needs_review", "pending_review", "active", 1],
  ["src_3", "Delivery and returns", "qa", "ready", "approved", "active", 4],
].map(([id, title, sourceType, state, approvalStatus, activeState, days]) => ({
  id, title, sourceType, sourceFormat: sourceType === "file" ? "xlsx" : "text", state, sourceVersion: 1, contentHash: null,
  extractionStatus: state === "needs_review" ? "ready" : "ready", approvalStatus, activeState, file: null, pageCount: 1, chunkCount: 3,
  companyExtraction: null, processingError: null, approvedAt: approvalStatus === "approved" ? AGO(Number(days)) : null,
  processedAt: AGO(Number(days)), disabledAt: null, lastIndexedAt: AGO(Number(days)), createdAt: AGO(Number(days)), updatedAt: AGO(Number(days)),
}));
const fact = (id: string, value: string, topic: string, risk: string, status: string, approvedBy: string | null) => ({
  id, sourceId: "src_1", sourceType: "instagram", category: topic, key: id, value, confidence: 0.9, status, topic, risk,
  approvedBy, autoApprovalRule: approvedBy === "auto" ? "own_profile_low_risk" : null, approvedAt: status === "approved" ? AGO(2) : null, updatedAt: AGO(2),
});
const FACTS = [
  fact("f1", "Oak dining table, 160 cm: 4 200 000 UZS", "prices", "money", "proposed", null),
  fact("f2", "Free delivery in Tashkent on orders over 3 000 000 UZS", "delivery", "money", "proposed", null),
  fact("f3", "Payment by cash, Click or Payme", "payment", "money", "proposed", null),
  fact("f4", "Showroom open Mon to Sat, 10:00 to 19:00", "hours", "low", "approved", "auto"),
  fact("f5", "Chairs come in oak, walnut and white", "products", "low", "approved", "auto"),
];
const READINESS = {
  score: 50,
  items: [
    { key: "channel_connected", done: true, weight: 25, action: "connect_channel", required: true, detail: { connected: 1 } },
    { key: "learning_done", done: true, weight: 25, action: "start_learning", required: true, detail: { state: "done", sourcesRead: 3, progress: 100 } },
    { key: "money_facts_confirmed", done: false, weight: 25, action: "confirm_facts", required: true, detail: { toConfirm: 3 } },
    { key: "tested", done: false, weight: 25, action: "open_test_chat", required: true, detail: { sent: 1, needed: 3 } },
  ],
  optional: [
    { key: "tone", done: false, usingDefault: true, action: "set_tone" },
    { key: "business_basics", done: true, usingDefault: false, action: "set_hours" },
    { key: "holding_message", done: false, usingDefault: true, action: "set_holding" },
  ],
  testChat: { limit: 50, used: 1, remaining: 49, resetsAt: AGO(-1) },
};
const BEHAVIOUR = {
  tonePreset: "friendly", customInstructions: "", customInstructionsMaxLength: 2000, replyLanguages: ["uz", "ru"],
  timezone: "Asia/Tashkent", businessHours: null, hoursNote: "Mon to Sat, 10:00 to 19:00", hoursChangedElsewhere: false,
  handoff: { complaintEscalation: true, maximumQuestionsBeforeHandoff: 4 },
  holdingMessage: { enabled: true, texts: texts("Thank you, we will answer you shortly."), automatic: [], personTexts: texts("A manager will reply to you soon."), personAutomatic: [] },
  beforeFlagging: { askClarifyingQuestion: true, askForContact: true },
  autoApproveLowRisk: true, learnFromTeamReplies: true,
  willBuyCheckIn: { enabled: false, texts: texts("Are you still interested?"), automatic: [] },
  templates: {
    greeting: { ...texts("Hello! How can we help?"), automatic: [] },
    disclosure: { ...texts("You are chatting with our assistant."), automatic: [] },
    outOfHours: { ...texts("We are closed now and will reply in the morning."), automatic: [] },
  },
  revision: 3,
};
const CONFIGURATION = {
  configuration: { businessProfile: { companyName: "Oslo Furniture", languages: ["uz", "ru"] }, behavior: {}, handoff: {} },
  completedSteps: [], launchedAt: null, revision: 2,
};

type Answer = unknown | { __status: number; __body: unknown };
type Scenario = { id: string; label: string; api: Record<string, Answer> };

const notInstalled = { __status: 404, __body: { error: { code: "SALES_OPERATOR_NOT_INSTALLED", message: "Sales Agent is not added to this workspace." } } };
const noRoute = { __status: 404, __body: { error: { code: "NOT_FOUND", message: "Not found" } } };

const SCENARIOS: Scenario[] = [
  { id: "running", label: "Sales Agent running", api: { workflow: WORKFLOW } },
  { id: "not-added", label: "Sales Agent not added (as in production today)", api: { channels: notInstalled, workflow: noRoute, billing: fx.billing.free, "/api/v1/account/devices": { devices: fx.devices.none }, members: { members: fx.members.solo } } },
];

const defaults: Record<string, Answer> = {
  "/api/v1/auth/refresh": { accessToken: "preview-token" },
  "/api/v1/me": fx.user,
  "/api/v1/workspaces": [fx.workspace],
  "/api/v1/workspaces/current": { workspace: fx.workspace, membership: { role: "owner", status: "active" }, permissions: fx.permissions.owner },
  "/api/v1/plans": [],
  "/api/v1/account/devices": { devices: fx.devices.single },
  "/api/v1/account/sessions": { sessions: fx.sessions.many },
  "/api/v1/account/security": fx.security.verified,
  "/api/v1/account/profile": fx.user,
  billing: fx.billing.paid,
  channels: { connections: fx.channels.connected },
  members: { members: fx.members.team },
  invoices: fx.invoices.some,
};

let scenario: Scenario = SCENARIOS[0];

function answerFor(pathname: string): Answer {
  const merged = { ...defaults, ...scenario.api };
  if (pathname in merged) return merged[pathname];
  if (pathname.endsWith("/billing")) return merged.billing;
  if (pathname.endsWith("/members")) return merged.members;
  if (pathname.includes("/invoices")) return merged.invoices;
  if (pathname.endsWith("/sales-operator/channels")) return merged.channels;
  if (pathname.endsWith("/sales-operator/workflow")) return merged.workflow ?? noRoute;
  if (merged.workflow && !(merged.workflow as { __status?: number }).__status) {
    if (pathname.endsWith("/agent-setup/readiness")) return READINESS;
    if (pathname.endsWith("/agent-setup/behaviour")) return BEHAVIOUR;
    if (pathname.endsWith("/sales-operator/knowledge")) return { sources: SOURCES };
    if (pathname.endsWith("/company-knowledge/facts")) return { facts: FACTS };
    if (pathname.endsWith("/sales-operator/configuration")) return CONFIGURATION;
  }
  if (pathname.includes("/sales-operator/")) return merged.channels && (merged.channels as { __status?: number }).__status ? merged.channels : {};
  return {};
}

const realFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.includes("/api/v1/")) {
    if (!realFetch) throw new TypeError("fetch is not available");
    return realFetch(input, init);
  }
  const method = (init?.method ?? "GET").toUpperCase();
  const { pathname } = new URL(url, "https://preview.invalid");
  if (method !== "GET" && !pathname.endsWith("/auth/refresh")) {
    return new Response(JSON.stringify({ error: { code: "PREVIEW_READ_ONLY", message: "This is a preview with sample data. Nothing is saved." } }), { status: 409, headers: { "content-type": "application/json" } });
  }
  const answer = answerFor(pathname) as { __status?: number; __body?: unknown };
  const status = answer && typeof answer === "object" && "__status" in answer ? answer.__status! : 200;
  const body = status === 200 ? answer : answer.__body;
  await new Promise((r) => setTimeout(r, 60));
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
};

/* --- Routes. ---------------------------------------------------------------- */
const ROUTES: Record<string, () => ReactNode> = {
  "/workspace": () => <AppShell><HomeView /></AppShell>,
  "/sales-operator": () => <SalesOperatorShell><SalesWorkflowView /></SalesOperatorShell>,
  "/sales-operator/channels": () => <SalesOperatorShell><ChannelsRoute /></SalesOperatorShell>,
  "/sales-operator/knowledge": () => <SalesOperatorShell><AgentSetupView part="knowledge" /></SalesOperatorShell>,
  "/sales-operator/agent": () => <SalesOperatorShell><AgentSetupView part="settings" /></SalesOperatorShell>,
  "/agents": () => <AppShell><AgentsPage /></AppShell>,
  "/settings/access": () => <AppShell><MembersRoute /></AppShell>,
  "/settings/billing": () => <AppShell><BillingRoute /></AppShell>,
};

function NotInPreview({ path }: { path: string }) {
  return (
    <AppShell>
      <div className="card"><div className="empty"><b>Not in this preview</b><p>{path} needs the real app. The preview covers Home, Sales Agent, Agents, Members and Billing.</p></div></div>
    </AppShell>
  );
}

function Router() {
  const path = usePathname();
  const render = ROUTES[path];
  return render ? <>{render()}</> : <NotInPreview path={path} />;
}

function PreviewBar({ onChange }: { onChange: (id: string) => void }) {
  return (
    <div style={{ position: "fixed", right: 12, bottom: 12, zIndex: 9999, display: "flex", gap: 8, alignItems: "center", padding: "6px 8px 6px 12px", borderRadius: 999, background: "rgba(14,22,48,.92)", color: "#fff", font: "500 12px/1 system-ui, sans-serif", boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>
      <span>Preview · sample data</span>
      <select aria-label="Sample state" defaultValue={scenario.id} onChange={(e) => onChange(e.target.value)} style={{ font: "inherit", borderRadius: 999, padding: "4px 8px", border: 0 }}>
        {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </div>
  );
}

function Preview() {
  const [key, setKey] = useState(0);
  useEffect(() => { if (!window.location.hash) navigate("/workspace", true); }, []);
  return (
    <>
      <FeatureProvider value={PREVIEW_FEATURES as never}>
        <AppProviders key={key}><Router /></AppProviders>
      </FeatureProvider>
      <PreviewBar onChange={(id) => { scenario = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]; setKey((k) => k + 1); }} />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Preview />);
