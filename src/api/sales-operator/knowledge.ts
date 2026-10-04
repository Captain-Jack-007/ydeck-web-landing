import { apiRequest } from "@/src/api/client";

/**
 * Company Knowledge.
 *
 * Shapes follow docs/server-contract/web-knowledge-guide.md, which is captured
 * from the running server rather than proposed. Note the guide exists in two
 * vintages: the copy in ui-inventory/ predates the 2026-10-02 server fixes and
 * still documents the Company Core as never recompiling. This client follows
 * the newer copy in docs/server-contract/.
 *
 * Only the routes the console uses today are here. The guide also covers facts,
 * conflicts, coverage, readiness, the six import types and the knowledge test;
 * those are listed in the report as available but not yet surfaced.
 */

export type SourceType = "text" | "qa" | "file" | "company_text" | "website" | "instagram";
export type ApprovalStatus = "draft" | "pending_review" | "approved";
export type ExtractionStatus = "pending" | "processing" | "ready" | "failed";
export type ActiveState = "active" | "disabled";
export type SourceState = "processing" | "needs_review" | "ready" | "failed" | "disabled";

export type KnowledgeSource = {
  id: string;
  sourceType: SourceType | string;
  sourceFormat: string;
  state: SourceState | string;
  sourceVersion: number;
  contentHash: string | null;
  extractionStatus: ExtractionStatus | string;
  approvalStatus: ApprovalStatus | string;
  activeState: ActiveState | string;
  title: string;
  file: Record<string, unknown> | null;
  pageCount: number;
  chunkCount: number;
  /** `status: "failed"` is normal locally: the extraction model is unreachable. */
  companyExtraction: {
    status: string;
    factCount: number;
    errorCode: string | null;
    completedAt: string | null;
  } | null;
  processingError: string | null;
  approvedAt: string | null;
  processedAt: string | null;
  disabledAt: string | null;
  lastIndexedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** One question-and-answer pair inside a Q&A source. */
export type KnowledgeEntry = {
  question: string;
  answer: string;
  language?: "uz" | "uz-Latn" | "uz-Cyrl" | "ru" | "en" | "zh";
  section?: string;
};

export type KnowledgeSourceDetail = KnowledgeSource & {
  text?: string | null;
  entries?: KnowledgeEntry[];
};

const basePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/knowledge`;

export function listKnowledgeSources(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<{ sources: KnowledgeSource[] }>(basePath(workspaceId), { signal })
    .then((response) => response.sources ?? []);
}

export function getKnowledgeSource(workspaceId: string, sourceId: string, signal?: AbortSignal) {
  return apiRequest<KnowledgeSourceDetail>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}`,
    { signal },
  );
}

/**
 * Add a question-and-answer source.
 *
 * `sourceType: "faq"` on the way in; the server stores and returns `"qa"`.
 * Bodies are strict — an unknown field is a 400 — so only the documented fields
 * are sent, and an entry's optional fields are omitted when empty rather than
 * sent as null.
 */
export function addQaSource(
  workspaceId: string,
  input: { title: string; entries: KnowledgeEntry[] },
) {
  return apiRequest<KnowledgeSource>(basePath(workspaceId), {
    method: "POST",
    body: {
      sourceType: "faq",
      title: input.title,
      entries: input.entries.map((entry) => ({
        question: entry.question,
        answer: entry.answer,
        ...(entry.language ? { language: entry.language } : {}),
        ...(entry.section ? { section: entry.section } : {}),
      })),
    },
  });
}

export function addTextSource(workspaceId: string, input: { title: string; text: string }) {
  return apiRequest<KnowledgeSource>(basePath(workspaceId), {
    method: "POST",
    body: { sourceType: "text", title: input.title, text: input.text },
  });
}

/**
 * Edit a text or Q&A source. Send only what changed.
 *
 * Changing the content starts a new `sourceVersion` and sends the source back
 * to review; changing only the title keeps both. That difference is worth
 * surfacing to the user before they save.
 */
export function updateKnowledgeSource(
  workspaceId: string,
  sourceId: string,
  input: { title?: string; text?: string; entries?: KnowledgeEntry[] },
) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}`,
    { method: "PUT", body: input },
  );
}

export function approveKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/approve`,
    { method: "POST", body: {} },
  );
}

export function unapproveKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/unapprove`,
    { method: "POST", body: {} },
  );
}

export function enableKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/enable`,
    { method: "POST", body: {} },
  );
}

export function disableKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/disable`,
    { method: "POST", body: {} },
  );
}

export function deleteKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<null>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}`,
    { method: "DELETE" },
  );
}

/* --- Derived state the UI needs --------------------------------------------- */

/**
 * Whether the live agent may use this source.
 *
 * The guide is explicit: approved AND enabled AND processed. Showing a source
 * as usable when any of the three is missing would tell the user the agent can
 * answer from it when it cannot.
 */
export function isUsableByAgent(source: KnowledgeSource): boolean {
  return source.approvalStatus === "approved"
    && source.activeState === "active"
    && source.extractionStatus === "ready"
    && source.state === "ready";
}

/** A short status label and tone for a source, from the guide's state table. */
export function sourceStatus(source: KnowledgeSource): { label: string; tone: "ok" | "warn" | "crit" | "idle" } {
  if (source.state === "failed" || source.extractionStatus === "failed") {
    return { label: "Could not be read", tone: "crit" };
  }
  if (source.activeState !== "active") return { label: "Disabled", tone: "idle" };
  if (source.extractionStatus === "processing" || source.state === "processing") {
    return { label: "Processing", tone: "idle" };
  }
  if (source.approvalStatus === "approved") return { label: "In use", tone: "ok" };
  if (source.approvalStatus === "pending_review") return { label: "Needs review", tone: "warn" };
  return { label: "Draft", tone: "idle" };
}
