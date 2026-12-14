import { apiRequest } from "@/src/api/client";
import type { Locale } from "@/src/i18n/locales";
import { uzbekLatinToCyrillic } from "@/src/i18n/uzbek-script";

/**
 * Sales Agent's workflow: the path the agent's own package declares, and where
 * this workspace stands on it.
 *
 * `GET /api/v1/workspaces/{id}/sales-operator/workflow`. The package carries the
 * step and section titles in English, Russian and Uzbek (Latin), so a step the
 * package adds later shows here without a change to the console. Parsed
 * defensively: an older server answers 404, and a workspace that never
 * installed the agent answers SALES_OPERATOR_NOT_INSTALLED; both are ordinary.
 */

export type PackageText = { en: string; ru: string; uz: string };

export type WorkflowSetupStep = {
  id: string;
  kind: "setup";
  section: string;
  title: PackageText;
  state: "done" | "current" | "todo";
};

export type WorkflowStage = {
  id: string;
  kind: "stage";
  section: string;
  title: PackageText;
  count: number;
  outcome: "won" | "lost" | null;
};

export type SalesWorkflow = {
  sections: { id: string; title: PackageText }[];
  defaultSection: string;
  phase: "setup" | "running";
  current: string | null;
  setupDone: number;
  setupTotal: number;
  openItems: number;
  setup: WorkflowSetupStep[];
  stages: WorkflowStage[];
  attention: { needsAttention: number; activeHandoffs: number; followUpsWaiting: number };
  runtimeStatus: string;
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const asCount = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

const asId = (value: unknown): string | null =>
  typeof value === "string" && /^[a-z][a-z0-9_-]{0,63}$/.test(value) ? value : null;

function asText(value: unknown): PackageText | null {
  const record = asRecord(value);
  if (!record) return null;
  const pick = (key: string) => (typeof record[key] === "string" ? (record[key] as string).trim().slice(0, 120) : "");
  const text = { en: pick("en"), ru: pick("ru"), uz: pick("uz") };
  return text.en ? text : null;
}

/** A package title in the person's language. Uzbek Cyrillic is the Latin text converted by rule. */
export function packageText(text: PackageText, locale: Locale): string {
  if (locale === "ru") return text.ru || text.en;
  if (locale === "uz-Latn") return text.uz || text.en;
  if (locale === "uz-Cyrl") return text.uz ? uzbekLatinToCyrillic(text.uz) : text.en;
  return text.en;
}

export function parseSalesWorkflow(raw: unknown): SalesWorkflow | null {
  const root = asRecord(raw);
  const surface = asRecord(root?.surface);
  const workflow = asRecord(root?.workflow);
  const progress = asRecord(root?.progress);
  if (!root || !surface || !workflow || !progress) return null;

  const sections: SalesWorkflow["sections"] = [];
  for (const entry of Array.isArray(surface.sections) ? surface.sections : []) {
    const section = asRecord(entry);
    const id = asId(section?.id);
    const title = asText(section?.title);
    if (id && title) sections.push({ id, title });
  }
  const defaultSection = asId(surface.defaultSection);
  if (!sections.length || !defaultSection) return null;

  const declared = new Map<string, Record<string, unknown>>();
  for (const entry of Array.isArray(workflow.steps) ? workflow.steps : []) {
    const step = asRecord(entry);
    const id = asId(step?.id);
    if (step && id) declared.set(id, step);
  }

  const setup: WorkflowSetupStep[] = [];
  const stages: WorkflowStage[] = [];
  for (const entry of Array.isArray(progress.steps) ? progress.steps : []) {
    const step = asRecord(entry);
    const id = asId(step?.id);
    const section = asId(step?.section);
    const title = asText(id ? declared.get(id)?.title : null);
    if (!step || !id || !section || !title) continue;
    if (step.kind === "setup") {
      const state = step.state === "done" || step.state === "current" ? step.state : "todo";
      setup.push({ id, kind: "setup", section, title, state });
    } else if (step.kind === "stage") {
      const outcome = step.outcome === "won" || step.outcome === "lost" ? step.outcome : null;
      stages.push({ id, kind: "stage", section, title, count: asCount(step.count), outcome });
    }
  }

  const attention = asRecord(root.attention);
  const runtime = asRecord(root.runtime);
  const current = asId(progress.current);
  return {
    sections,
    defaultSection,
    phase: progress.phase === "running" ? "running" : "setup",
    current: current && setup.some((step) => step.id === current) ? current : null,
    setupDone: setup.filter((step) => step.state === "done").length,
    setupTotal: setup.length,
    openItems: stages.filter((stage) => !stage.outcome).reduce((total, stage) => total + stage.count, 0),
    setup,
    stages,
    attention: {
      needsAttention: asCount(attention?.needsAttention),
      activeHandoffs: asCount(attention?.activeHandoffs),
      followUpsWaiting: asCount(attention?.followUpsWaiting),
    },
    runtimeStatus: typeof runtime?.status === "string" ? runtime.status : "stopped",
  };
}

export async function getSalesWorkflow(workspaceId: string, signal?: AbortSignal): Promise<SalesWorkflow | null> {
  const raw = await apiRequest<unknown>(
    `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/workflow`,
    { signal },
  );
  return parseSalesWorkflow(raw);
}

/**
 * Where each section the package declares opens in this console.
 *
 * The package names its sections; each surface decides where they live. An id
 * this console does not know yet opens the tool's own workflow page.
 */
export const SALES_SECTION_HREFS: Record<string, string> = {
  workflow: "/sales-operator",
  conversations: "/sales-operator/conversations",
  leads: "/sales-operator/leads",
  channels: "/sales-operator/channels",
  setup: "/sales-operator/agent",
};

export function sectionHref(section: string): string {
  return SALES_SECTION_HREFS[section] ?? "/sales-operator";
}

/**
 * Setup steps that open a page other than their section's. The package places
 * teaching, prices and the test under "setup"; this console splits setup into
 * Company knowledge and Agent settings, and those three are done on the first.
 */
export const SALES_STEP_HREFS: Record<string, string> = {
  learn_business: "/sales-operator/knowledge",
  confirm_prices: "/sales-operator/knowledge",
  test_agent: "/sales-operator/knowledge",
};

/** Where a workflow step is done. */
export function stepHref(step: { id: string; section: string }): string {
  return SALES_STEP_HREFS[step.id] ?? sectionHref(step.section);
}
