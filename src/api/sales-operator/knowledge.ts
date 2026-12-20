import { apiRequest } from "@/src/api/client";
import type { MessageKey, PluralKey } from "@/src/i18n/keys";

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
/** A turned-off source is `archived` on the server; its `state` reads "disabled". */
export type ActiveState = "active" | "archived";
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
  /**
   * Whether the agent can search the file (server PR "choose which files are searched"). Missing on older
   * servers, where nothing about search is shown. `usedInReplies` says whether replies read it today: only
   * approved files until the server turns on searching every read file.
   */
  search?: KnowledgeSearchInfo;
  /** `status: "failed"` is normal locally: the extraction model is unreachable. */
  companyExtraction: {
    status: string;
    factCount: number;
    errorCode: string | null;
    completedAt: string | null;
    /**
     * Learning in the background, one part of the text at a time: how far it is, and the parts that failed
     * (each can be read again). Null for a source read in one go.
     */
    progress?: {
      partsTotal: number;
      partsDone: number;
      failedParts: Array<{ index: number; errorCode: string }>;
    } | null;
  } | null;
  /** Why reading the source failed. An object, not text: render `.message`. */
  processingError: { code: string; message: string } | null;
  approvedAt: string | null;
  processedAt: string | null;
  disabledAt: string | null;
  lastIndexedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeSearchInfo = {
  state: "searchable" | "off" | "processing" | "failed" | string;
  passages: number;
  usedInReplies: boolean;
  offReason: "stopped" | "approval_withdrawn" | null | string;
};

/** One passage the search found, as `POST .../knowledge/search` returns it. */
export type KnowledgeSearchResult = {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  text: string;
  score: number;
  method: string;
  metadata: {
    pageNumber: number | null;
    section: string | null;
    question: string | null;
    sourceFormat: string;
    sourceType: string;
  };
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

/** On the answer to a create or an upload whose content is already a source: nothing was created. */
export type CreatedKnowledgeSource = KnowledgeSource & { duplicate?: true };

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
  return apiRequest<CreatedKnowledgeSource>(`${basePath(workspaceId)}/upload`, { method: "POST", body });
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

/** Reads the source again, and learns its facts again if nothing was learned from it. */
export function reprocessKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/reprocess`,
    { method: "POST", body: {} },
  );
}

/** Reads one part of a source that failed again, in the background. `partIndex` counts from 0. */
export function retryKnowledgePart(workspaceId: string, sourceId: string, partIndex: number) {
  return apiRequest<KnowledgeSource>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}/parts/${partIndex}/retry`,
    { method: "POST", body: {} },
  );
}

export function deleteKnowledgeSource(workspaceId: string, sourceId: string) {
  return apiRequest<null>(
    `${basePath(workspaceId)}/${encodeURIComponent(sourceId)}`,
    { method: "DELETE" },
  );
}

/* --- Facts ------------------------------------------------------------------- */

/**
 * What the agent learned from a source, one statement at a time.
 *
 * `risk` decides who approves it. `money` (prices, discounts, delivery, payment,
 * returns, stock, anything with an amount in it) is always the owner's to
 * confirm. `low` may have been approved by the rule: `approvedBy: "auto"`.
 */
export type FactRisk = "money" | "low" | "other";

export type KnowledgeFact = {
  id: string;
  sourceId: string | null;
  sourceType: string;
  category: string;
  key: string;
  value: string;
  confidence: number;
  status: "proposed" | "approved" | "rejected" | "disabled" | string;
  topic: string | null;
  risk: FactRisk;
  approvedBy: "auto" | "person" | null;
  autoApprovalRule: string | null;
  approvedAt: string | null;
  updatedAt: string | null;
};

const factsPath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/company-knowledge/facts`;

export function listKnowledgeFacts(workspaceId: string, signal?: AbortSignal) {
  return apiRequest<{ facts: KnowledgeFact[] }>(factsPath(workspaceId), { signal }).then((response) => response.facts ?? []);
}

type FactResult = KnowledgeFact & { followUp?: WaitingCustomersFollowUp };

/** Confirm (approve) a fact. The agent then answers whoever was waiting for it. */
export function approveKnowledgeFact(workspaceId: string, factId: string) {
  return apiRequest<FactResult>(`${factsPath(workspaceId)}/${encodeURIComponent(factId)}/approve`, { method: "POST", body: {} });
}

export function rejectKnowledgeFact(workspaceId: string, factId: string) {
  return apiRequest<FactResult>(`${factsPath(workspaceId)}/${encodeURIComponent(factId)}/reject`, { method: "POST", body: {} });
}

export type ConfirmFactsResult = {
  approved: string[];
  skipped: Array<{ factId: string; reason: string }>;
  followUp?: WaitingCustomersFollowUp;
};

/**
 * "Confirm all": the owner saw every one of these facts in one window and confirmed them together, money
 * included. Only the facts listed change, and only while they are still waiting; the rest come back skipped.
 */
export function confirmKnowledgeFacts(workspaceId: string, factIds: readonly string[]) {
  return apiRequest<ConfirmFactsResult>(`${factsPath(workspaceId)}/confirm-many`, { method: "POST", body: { factIds: [...factIds] } });
}

export type RejectFactsResult = {
  rejected: string[];
  skipped: Array<{ factId: string; reason: string }>;
};

/**
 * "Reject all": the owner saw every one of these facts in one window and set them all aside. Only facts still
 * waiting change; the rest come back skipped.
 */
export function rejectKnowledgeFacts(workspaceId: string, factIds: readonly string[]) {
  return apiRequest<RejectFactsResult>(`${factsPath(workspaceId)}/reject-many`, { method: "POST", body: { factIds: [...factIds] } });
}

/** An automatically approved fact goes back to waiting, and is never auto-approved again. */
export function undoAutoApproval(workspaceId: string, factId: string) {
  return apiRequest<FactResult>(`${factsPath(workspaceId)}/${encodeURIComponent(factId)}/undo-auto-approval`, { method: "POST", body: {} });
}

/** Rewrite a fact. Saving it is a person's approval: the agent uses this wording from then on. */
export function editKnowledgeFact(workspaceId: string, factId: string, value: string) {
  return apiRequest<FactResult>(`${factsPath(workspaceId)}/${encodeURIComponent(factId)}`, { method: "PATCH", body: { value } });
}

/**
 * The facts the knowledge card shows, in its three groups.
 *
 *   toConfirm  proposed and about money: the owner's, shown first
 *   auto       approved by the low-risk rule: can be undone
 *   other      proposed and not about money: also waiting, less urgent
 *
 * Facts a person approved, rejected or switched off are not listed: they are
 * settled, and the sources below say where they came from.
 */
export function groupFacts(facts: readonly KnowledgeFact[]): { toConfirm: KnowledgeFact[]; auto: KnowledgeFact[]; other: KnowledgeFact[] } {
  return {
    toConfirm: facts.filter((fact) => fact.status === "proposed" && fact.risk === "money"),
    auto: facts.filter((fact) => fact.status === "approved" && fact.approvedBy === "auto"),
    other: facts.filter((fact) => fact.status === "proposed" && fact.risk !== "money"),
  };
}

const TOPIC_GROUP: Record<string, MessageKey> = {
  prices: "knowledge.group.prices",
  delivery_area: "knowledge.group.delivery",
  payment: "knowledge.group.payment",
  returns_guarantee: "knowledge.group.returns",
  hours: "knowledge.group.hours_contacts",
  contacts: "knowledge.group.hours_contacts",
  products_services: "knowledge.group.products",
  booking: "knowledge.group.booking",
  faqs: "knowledge.group.questions",
};

const CATEGORY_GROUP: Record<string, MessageKey> = {
  pricing: "knowledge.group.prices",
  promotion: "knowledge.group.prices",
  product: "knowledge.group.products",
  service: "knowledge.group.products",
  contact: "knowledge.group.hours_contacts",
  website: "knowledge.group.hours_contacts",
  social_profile: "knowledge.group.hours_contacts",
  company_name: "knowledge.group.company",
  industry: "knowledge.group.company",
  description: "knowledge.group.company",
  target_customer: "knowledge.group.company",
  value_proposition: "knowledge.group.company",
  market: "knowledge.group.company",
  language: "knowledge.group.company",
  integration: "knowledge.group.company",
  non_offer: "knowledge.group.products",
  brand_voice: "knowledge.group.selling",
  sales_instruction: "knowledge.group.selling",
};

/** The short word beside a fact: what it is about. The topic says more than the category. */
export function factGroupKey(fact: Pick<KnowledgeFact, "category" | "topic">): MessageKey {
  return (fact.topic && TOPIC_GROUP[fact.topic]) || CATEGORY_GROUP[fact.category] || "knowledge.group.other";
}

const DISPLAY_GROUP: Record<string, MessageKey> = {
  products: "knowledge.group.products",
  prices: "knowledge.group.prices",
  delivery: "knowledge.group.delivery",
  payment: "knowledge.group.payment",
  returns: "knowledge.group.returns",
  hours_contacts: "knowledge.group.hours_contacts",
  policies: "knowledge.group.policies",
  other: "knowledge.group.other",
};

/** The server's own display group of a fact used in a test reply. */
export function displayGroupKey(group: string): MessageKey {
  return DISPLAY_GROUP[group] ?? "knowledge.group.other";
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

/**
 * A source the agent learned nothing from: learning failed for a reason other than credits, or finished
 * with no facts. "Read again" is offered for it.
 */
export function needsReadAgain(source: Pick<KnowledgeSource, "extractionStatus" | "activeState" | "companyExtraction">): boolean {
  if (source.activeState !== "active" || source.extractionStatus !== "ready" || !source.companyExtraction) return false;
  const { status, errorCode, factCount } = source.companyExtraction;
  if (status === "failed") return errorCode !== "CREDITS_EXHAUSTED";
  return status === "ready" && factCount === 0;
}

/** Learning from the source failed for a reason other than credits: an error, not "nothing in it". */
export function learningFailed(source: Pick<KnowledgeSource, "companyExtraction">): boolean {
  return source.companyExtraction?.status === "failed" && source.companyExtraction.errorCode !== "CREDITS_EXHAUSTED";
}

/** Why learning failed, in words for the owner, from the server's error code. */
export function learningFailureKey(errorCode: string | null | undefined): MessageKey {
  if (errorCode === "LLM_EMPTY_RESPONSE" || errorCode === "LLM_TRUNCATED_RESPONSE" || errorCode === "COMPANY_KNOWLEDGE_MODEL_OUTPUT_INVALID") return "knowledge.failure.modelAnswer";
  if (errorCode === "CREDITS_EXHAUSTED") return "knowledge.failure.noCredits";
  if (errorCode === "LEARNING_INTERRUPTED" || errorCode === "SOURCE_CHANGED") return "knowledge.failure.interrupted";
  return "knowledge.failure.modelUnavailable";
}

/** The source is being learned in the background right now, part by part. */
export function learningInBackground(source: Pick<KnowledgeSource, "companyExtraction">): boolean {
  return source.companyExtraction?.status === "processing" && Boolean(source.companyExtraction.progress);
}

/**
 * "Reading part 2 of 5", and the facts found so far, while a source is learned in the background. The part
 * shown is the one being read: one past those finished, never past the last.
 */
export function learningProgress(source: Pick<KnowledgeSource, "companyExtraction">): { part: number; total: number; facts: number } | null {
  const extraction = source.companyExtraction;
  if (!extraction || extraction.status !== "processing" || !extraction.progress || extraction.progress.partsTotal <= 0) return null;
  const { partsDone, partsTotal } = extraction.progress;
  return { part: Math.min(partsDone + 1, partsTotal), total: partsTotal, facts: extraction.factCount };
}

/** Parts of the source that could not be read, numbered from 1 for the owner, each with why. */
export function failedLearningParts(source: Pick<KnowledgeSource, "companyExtraction">): Array<{ index: number; part: number; reason: MessageKey }> {
  return (source.companyExtraction?.progress?.failedParts ?? [])
    .slice()
    .sort((a, b) => a.index - b.index)
    .map((failed) => ({ index: failed.index, part: failed.index + 1, reason: learningFailureKey(failed.errorCode) }));
}

/**
 * Search the files the way the agent does, for "Search your files". The server answers from the same files
 * replies read, so the owner sees what the agent would find.
 */
export function searchKnowledgeFiles(workspaceId: string, query: string, signal?: AbortSignal) {
  return apiRequest<{ query: string; results: KnowledgeSearchResult[] }>(`${basePath(workspaceId)}/search`, {
    method: "POST",
    body: { query: query.trim().slice(0, 500), topK: 5 },
    signal,
  }).then((response) => response.results ?? []);
}

/**
 * One line under a file about search: how many passages can be searched and whether replies read them today.
 * null when the server says nothing about search, or the file is off, still being read or failed (the status
 * pill already says so).
 */
export function searchNote(source: Pick<KnowledgeSource, "search">): { key: MessageKey; count: number } | null {
  const search = source.search;
  if (!search || search.state !== "searchable") return null;
  return {
    key: search.usedInReplies ? "knowledge.search.inReplies" : "knowledge.search.notInReplies",
    count: search.passages,
  };
}

/** Where a found passage is in its file: the page, the section or the question it answers. */
export function searchResultPlace(result: Pick<KnowledgeSearchResult, "metadata">): { key: MessageKey; value: string | number } | null {
  if (result.metadata.question) return { key: "knowledge.search.place.question", value: result.metadata.question };
  if (result.metadata.pageNumber) return { key: "knowledge.search.place.page", value: result.metadata.pageNumber };
  if (result.metadata.section) return { key: "knowledge.search.place.section", value: result.metadata.section };
  return null;
}

/** A short status and tone for a source, from the guide's state table. */
export function sourceStatus(source: KnowledgeSource): { label: MessageKey; tone: "ok" | "warn" | "crit" | "idle" } {
  if (source.state === "failed" || source.extractionStatus === "failed") {
    return { label: "knowledge.status.failed", tone: "crit" };
  }
  // Not read because the workspace ran out of credits: it is read once credits are back.
  if (source.companyExtraction?.status === "failed" && source.companyExtraction.errorCode === "CREDITS_EXHAUSTED") {
    return { label: "knowledge.status.noCredits", tone: "warn" };
  }
  if (source.activeState !== "active") return { label: "knowledge.status.disabled", tone: "idle" };
  if (source.extractionStatus === "processing" || source.state === "processing" || source.companyExtraction?.status === "processing") {
    return { label: "knowledge.status.processing", tone: "idle" };
  }
  // The text was read, but no fact about the business came out of it: the model failed, or found nothing.
  // The agent can only quote it word for word, so the owner is told, and offered to read it again.
  if (learningFailed(source) && source.activeState === "active") return { label: "knowledge.status.learnFailed", tone: "crit" };
  if (needsReadAgain(source)) return { label: "knowledge.status.notLearned", tone: "warn" };
  if (source.approvalStatus === "approved") return { label: "knowledge.status.inUse", tone: "ok" };
  if (source.approvalStatus === "pending_review") return { label: "knowledge.status.needsReview", tone: "warn" };
  return { label: "knowledge.status.draft", tone: "idle" };
}

const SOURCE_KIND: Record<string, MessageKey> = {
  qa: "knowledge.kind.qa",
  text: "knowledge.kind.text",
  file: "knowledge.kind.file",
  company_text: "knowledge.kind.company_text",
  website: "knowledge.kind.website",
  instagram: "knowledge.kind.instagram",
};

/** What a source is, in a word or two. null for a type the console has no name for: its own code is shown. */
export function sourceKindKey(source: Pick<KnowledgeSource, "sourceType" | "sourceFormat">): MessageKey | null {
  if (isTableSource(source)) return "knowledge.kind.spreadsheet";
  return SOURCE_KIND[source.sourceType] ?? null;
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
export function knowledgeFileIssue(file: { name: string; size: number }): MessageKey | null {
  const name = file.name.toLowerCase();
  if (!KNOWLEDGE_FILE_EXTENSIONS.some((extension) => name.endsWith(extension))) return "knowledge.file.type";
  if (file.size === 0) return "knowledge.file.empty";
  if (file.size > KNOWLEDGE_FILE_MAX_BYTES) return "knowledge.file.tooLarge";
  return null;
}

/** Why a column mapping cannot be saved, or null when it can. The server applies the same rules. */
export function tableMappingIssue(mapping: KnowledgeTableMapping, columnCount: number): MessageKey | null {
  const roles: TableColumnRole[] = ["name", "code", "price", "currency", "unit", "description"];
  const used = roles.map((role) => mapping[role]).filter((index): index is number => index !== null);
  if (mapping.name === null && mapping.code === null) return "knowledge.table.issue.nameOrCode";
  if (used.some((index) => index < 0 || index >= columnCount)) return "knowledge.table.issue.missing";
  if (new Set(used).size !== used.length) return "knowledge.table.issue.twice";
  return null;
}

/** One sentence of the follow-up report: a plural with its count, or a plain key with one. */
export type FollowUpLine = { plural: PluralKey; count: number } | { key: MessageKey; count: number };

/**
 * What happened to the customers who were waiting, as the sentences to show.
 *
 * Empty when nobody was waiting, so approving something on a quiet workspace
 * does not announce "0 customers answered".
 */
export function followUpLines(followUp: WaitingCustomersFollowUp | null | undefined): FollowUpLine[] {
  if (!followUp) return [];
  const lines: FollowUpLine[] = [];
  if (followUp.answered.length) lines.push({ plural: "knowledge.followUp.answered", count: followUp.answered.length });
  if (followUp.outsideWindow.length) lines.push({ key: "knowledge.followUp.outside", count: followUp.outsideWindow.length });
  if (followUp.stillWaiting.length) lines.push({ plural: "knowledge.followUp.waiting", count: followUp.stillWaiting.length });
  if (followUp.notChecked) lines.push({ plural: "knowledge.followUp.background", count: followUp.notChecked });
  return lines;
}

/**
 * Whether a source can be approved now. The server refuses (409
 * KNOWLEDGE_NOT_APPROVED) until it has been read: extraction `ready` and the
 * source neither failed nor still processing.
 */
export function canApproveSource(source: Pick<KnowledgeSource, "state" | "extractionStatus">): boolean {
  return source.extractionStatus === "ready" && source.state !== "failed" && source.state !== "processing";
}

/** Why Approve is unavailable, or null when it is available. */
export function approveBlockedKey(source: Pick<KnowledgeSource, "state" | "extractionStatus">): MessageKey | null {
  if (canApproveSource(source)) return null;
  if (source.state === "failed" || source.extractionStatus === "failed") return "knowledge.source.failedHint";
  return "knowledge.source.readingHint";
}

/* --- Questions customers asked ----------------------------------------------- */

/**
 * A question a customer asked that the agent had no approved answer for. The
 * server keeps one per question: when another customer asks the same thing,
 * `askedCount` goes up instead of a second question appearing. Contact details
 * are removed before it is stored, and the customer's words are deleted once
 * it is answered.
 *
 * A vague answer gets one `follow_up` question, asked once.
 */
export type CustomerQuestion = {
  id: string;
  kind: "customer_question" | "follow_up";
  topic: string;
  text: string;
  status: "pending" | "answered" | "skipped" | "superseded";
  parentQuestionId: string | null;
  askedCount: number;
  createdAt: string | null;
};

/** A fact learned from an answer, as the answer call returns it. */
export type AnswerFact = { id: string; text: string; status: string; category: string };

export type QuestionAnswerResult = {
  question: CustomerQuestion;
  followUps: CustomerQuestion[];
  facts: AnswerFact[];
  /** When the agent could use the answer at once: what happened to the customers waiting for it. */
  followUp?: WaitingCustomersFollowUp;
};

const questionsPath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/sales-operator/knowledge-interview/questions`;

/** Open questions for the owner: what customers asked, and the follow-ups to vague answers. */
export async function listCustomerQuestions(workspaceId: string, signal?: AbortSignal): Promise<CustomerQuestion[]> {
  const page = (kind: CustomerQuestion["kind"]) => apiRequest<{ questions: CustomerQuestion[] }>(
    `${questionsPath(workspaceId)}?status=pending&kind=${kind}&limit=50`,
    { signal },
  ).then((response) => response.questions ?? []);
  const [asked, followUps] = await Promise.all([page("customer_question"), page("follow_up")]);
  return orderCustomerQuestions([...asked, ...followUps]);
}

/**
 * Most asked first, then newest. A follow-up sits right after the question it
 * follows up when that one is listed, so the owner reads them together.
 */
export function orderCustomerQuestions(questions: readonly CustomerQuestion[]): CustomerQuestion[] {
  const byNeed = (a: CustomerQuestion, b: CustomerQuestion) => (b.askedCount - a.askedCount) || (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  const roots = questions.filter((question) => !question.parentQuestionId || !questions.some((other) => other.id === question.parentQuestionId)).sort(byNeed);
  return roots.flatMap((root) => [root, ...questions.filter((question) => question.parentQuestionId === root.id)]);
}

/**
 * Answer in the owner's own words. The agent learns from the answer like any
 * text: low-risk facts may be approved by the rule, anything about money waits
 * to be confirmed. The key makes a retried press harmless.
 */
export function answerCustomerQuestion(workspaceId: string, questionId: string, text: string, idempotencyKey: string) {
  return apiRequest<QuestionAnswerResult>(`${questionsPath(workspaceId)}/${encodeURIComponent(questionId)}/answer`, {
    method: "POST",
    body: { text, idempotencyKey },
  });
}

/** Not something the agent should answer: the question goes, and is not asked again. */
export function skipCustomerQuestion(workspaceId: string, questionId: string) {
  return apiRequest<QuestionAnswerResult>(`${questionsPath(workspaceId)}/${encodeURIComponent(questionId)}/answer`, {
    method: "POST",
    body: { skip: true },
  });
}

/** What an answer taught: how many facts the agent uses now, and how many wait for the owner. */
export function answerOutcome(result: Pick<QuestionAnswerResult, "facts" | "followUps">): { using: number; waiting: number; followUp: boolean } {
  return {
    using: result.facts.filter((fact) => fact.status === "approved").length,
    waiting: result.facts.filter((fact) => fact.status === "proposed").length,
    followUp: result.followUps.length > 0,
  };
}
