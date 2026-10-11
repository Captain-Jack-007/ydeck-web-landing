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
 * conflicts, coverage and the website and Instagram imports; those are
 * available on the server and not surfaced yet.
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

/** Which column of an uploaded spreadsheet holds what: a 0-based column number, or null for none. */
export type KnowledgeTableMapping = {
  hasHeader: boolean;
  name: number | null;
  code: number | null;
  price: number | null;
  currency: number | null;
  unit: number | null;
  description: number | null;
};

export type TableColumnRole = Exclude<keyof KnowledgeTableMapping, "hasHeader">;

/** On the detail of a `.csv` or `.xlsx` source. One fact is built from each row. */
export type KnowledgeTableView = {
  columns: { index: number; header: string | null }[];
  /** The first five data rows. */
  sampleRows: string[][];
  rowCount: number;
  mapping: KnowledgeTableMapping;
  /** Who chose the mapping last. An owner's choice is never replaced by a proposal. */
  mappingBy: "rules" | "model" | "owner";
};

export type KnowledgeSourceDetail = KnowledgeSource & {
  text?: string | null;
  entries?: KnowledgeEntry[];
  table?: KnowledgeTableView;
};

/**
 * What happened to the customers who were waiting for an answer, returned by
 * every call that approves knowledge. Arrays hold conversation ids.
 */
export type WaitingCustomersFollowUp = {
  checked: number;
  sent: number;
  /** The agent sent the answer; the flag is closed. */
  answered: string[];
  /** Instagram or Messenger, over 24 hours since the customer wrote: nothing could be sent. */
  outsideWindow: string[];
  /** The approved knowledge does not answer the question, or automated replies are off. */
  stillWaiting: string[];
  /** Waiting conversations beyond the 25 checked in this call. */
  notChecked: number;
  /** The background job checking the rest; null when this call covered everyone. */
  jobId: string | null;
};

/** The file types `POST /knowledge/upload` reads. */
export const KNOWLEDGE_FILE_EXTENSIONS = [".pdf", ".docx", ".txt", ".csv", ".xlsx"] as const;
export const KNOWLEDGE_FILE_MAX_BYTES = 10 * 1024 * 1024;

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

/**
 * Upload a file as a source.
 *
 * Multipart, field `file`. A `.csv` or `.xlsx` is read in code, one proposed
 * fact per row; the rest are read as text. The source starts unapproved.
 */
export function uploadKnowledgeFile(workspaceId: string, input: { file: File; title?: string }) {
  const body = new FormData();
  body.append("file", input.file);
  if (input.title?.trim()) body.append("title", input.title.trim());
  return apiRequest<KnowledgeSource>(`${basePath(workspaceId)}/upload`, { method: "POST", body });
}

/**
 * Correct which column of a spreadsheet is which. Rebuilds that source's facts.
 *
 * 400 when a column does not exist, is used twice, or neither `name` nor
 * `code` is chosen.
 */
export function updateKnowledgeTableMapping(workspaceId: string, sourceId: string, mapping: KnowledgeTableMapping) {
  return apiRequest<KnowledgeSourceDetail>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/table-mapping`,
    { method: "PUT", body: { mapping } },
  );
}

/** Approving also has the agent answer the customers who were waiting; `followUp` says how that went. */
export function approveKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<KnowledgeSource & { followUp?: WaitingCustomersFollowUp }>(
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

/** A source title from a file name: the name without its extension, within the server's 240 characters. */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[A-Za-z0-9]{1,5}$/, "").trim();
  return (base || name.trim() || "Uploaded file").slice(0, 240);
}

/** Whether a source is a spreadsheet, and so has a column mapping to check. */
export function isTableSource(source: Pick<KnowledgeSource, "sourceFormat">): boolean {
  return source.sourceFormat === "csv" || source.sourceFormat === "xlsx";
}

/** Why a file cannot be uploaded, or null when it can. Checked before sending 10 MB to be refused. */
export function knowledgeFileIssue(file: { name: string; size: number }): string | null {
  const name = file.name.toLowerCase();
  if (!KNOWLEDGE_FILE_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "Choose a PDF, DOCX, TXT, CSV or XLSX file.";
  }
  if (file.size === 0) return "This file is empty.";
  if (file.size > KNOWLEDGE_FILE_MAX_BYTES) return "This file is larger than 10 MB.";
  return null;
}

/** Why a column mapping cannot be saved, or null when it can. The server applies the same rules. */
export function tableMappingIssue(mapping: KnowledgeTableMapping, columnCount: number): string | null {
  const roles: TableColumnRole[] = ["name", "code", "price", "currency", "unit", "description"];
  const used = roles.map((role) => mapping[role]).filter((index): index is number => index !== null);
  if (mapping.name === null && mapping.code === null) return "Choose the column with the product name or its code.";
  if (used.some((index) => index < 0 || index >= columnCount)) return "A chosen column does not exist in this table.";
  if (new Set(used).size !== used.length) return "A column can be used for one thing only.";
  return null;
}

/**
 * One or two sentences for the owner about the customers who were waiting.
 *
 * Returns null when nobody was waiting, so approving a source on a quiet
 * workspace does not announce "0 customers answered".
 */
export function followUpSummary(followUp: WaitingCustomersFollowUp | null | undefined): string | null {
  if (!followUp) return null;
  const answered = followUp.answered.length;
  const outside = followUp.outsideWindow.length;
  const waiting = followUp.stillWaiting.length;
  if (answered + outside + waiting + followUp.notChecked === 0) return null;

  const people = (count: number) => `${count} waiting customer${count === 1 ? "" : "s"}`;
  const parts: string[] = [];
  if (answered) parts.push(`Sales Agent answered ${people(answered)}.`);
  if (outside) {
    parts.push(`${outside} could not be messaged because the 24-hour window has closed; they get the answer when they next write.`);
  }
  if (waiting) parts.push(`${waiting} ${waiting === 1 ? "is" : "are"} still waiting: this does not answer their question.`);
  if (followUp.notChecked) parts.push(`${followUp.notChecked} more ${followUp.notChecked === 1 ? "is" : "are"} being checked in the background.`);
  return parts.join(" ");
}
