# Company Knowledge — guide for the web console

Everything the web console needs to build Company Knowledge: how it works, who may do what, every route with real requests and responses, status rules, mappings, file rules, the realtime connection, local development, and known issues.

**How the examples were produced.** Every response marked as captured is a real response from the YDeck API running locally against the development seed (`npm run seed:dev`) in a throwaway database, signed in as the seed users, with all outbound internet calls blocked. That means the language model, the embeddings provider, Meta and the open web were unreachable. Where a successful response needs one of those, the shape is given and marked **(contract)**. Ids and timestamps are from that local run.

TypeScript types for everything in this guide: `frontend-types.ts`, section "knowledge" (shipped alongside this guide).

**Updated 2026-10-02:** Known issues 1, 2, 3, 5 and 13 are fixed on the server (see [15](#15-known-issues-and-planned-changes)); the affected examples were captured again after the fixes.

## Contents

1. [Basics: base path, auth, errors, limits](#1-basics)
2. [How knowledge works](#2-how-knowledge-works)
3. [Who can do what](#3-who-can-do-what)
4. [Source statuses](#4-source-statuses)
5. [Routes: sources](#5-routes-sources)
6. [Routes: facts](#6-routes-facts)
7. [Routes: coverage and readiness](#7-routes-coverage-and-readiness)
8. [Knowledge test over HTTP](#8-knowledge-test-over-http)
9. [Knowledge test over the socket](#9-knowledge-test-over-the-socket)
10. [Type and value mappings](#10-type-and-value-mappings)
11. [Editing an approved source](#11-editing-an-approved-source)
12. [File upload rules](#12-file-upload-rules)
13. [Realtime connection](#13-realtime-connection)
14. [Local development](#14-local-development)
15. [Known issues and planned changes](#15-known-issues-and-planned-changes)
16. [Error codes](#16-error-codes)
17. [TypeScript types](#17-typescript-types)

## 1. Basics

- **Base path:** `/api/v1/workspaces/{workspaceId}/sales-operator`. All paths below are relative to it unless they start with `/api/v1/`.
- **Auth:** `Authorization: Bearer <access token>` — the access token from the web sign-in. Refresh it the usual way (`POST /api/v1/auth/refresh`); a 401 means the token expired.
- **Do not use** `/api/v1/desktop/...` routes. They exist for the Desktop app, need a Desktop session, and will reject the web's token. Everything in this guide is available on the workspace routes above.
- **Prerequisite:** the Sales Operator must be installed in the workspace. If not, every route returns `404 SALES_OPERATOR_NOT_INSTALLED`.
- **JSON bodies:** send `Content-Type: application/json`. Request bodies are strict: an unknown field returns `400 BAD_REQUEST` ("Validation failed") with the offending field in `details`. JSON bodies are limited to 1 MB.
- **Ids** are 24-character hexadecimal strings. Timestamps are ISO 8601 strings in UTC.

**Error format** (every error except 429):

```json
{
  "error": {
    "code": "KNOWLEDGE_SOURCE_STATE_INVALID",
    "message": "The knowledge source cannot perform this transition.",
    "details": {
      "retryable": false,
      "correlationId": "29fcb9d1-81c9-4b91-afaa-3ca26884c50c"
    },
    "requestId": "29fcb9d1-81c9-4b91-afaa-3ca26884c50c",
    "retryable": false
  }
}
```

- `error.code` — stable code; see [16. Error codes](#16-error-codes).
- `error.message` — English, safe to log; show your own translated text by `code`.
- `error.details` — for validation errors an array of field problems; otherwise an object that may include `retryable`, `remediation`, `correlationId` and other fields.
- **Retrying:** the top-level `retryable` is true only for 5xx and 429. Some errors also carry `details.retryable: true` (for example `COMPANY_WEBSITE_IMPORT_FAILED`). Treat an error as retryable when **either** is true.
- `requestId` — quote it when reporting a problem.

Validation error example (captured: adding text with only spaces):

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Validation failed",
    "details": [
      {
        "origin": "string",
        "code": "too_small",
        "minimum": 1,
        "inclusive": true,
        "path": [
          "text"
        ],
        "message": "Too small: expected string to have >=1 characters"
      }
    ],
    "requestId": "918f9b41-ae9a-42c8-a4e5-7ba9c75b3185",
    "retryable": false
  }
}
```

**Rate limits:** 300 requests per minute per IP across the API, and 120 per minute per IP for the write routes in this guide (add, edit, approve, delete, imports, re-process, rebuild, fact actions, knowledge test). When exceeded the server returns **`429` with a plain-text body** `Too many requests, please try again later.` (not JSON) and `RateLimit-*` headers. Back off and retry.

## 2. How knowledge works

**Sources** are what people add: pasted text, question-and-answer lists, uploaded files (PDF, DOCX, TXT), company text, a website import, or an Instagram import. The server reads each source, splits it into searchable passages and stores them. A source must be **approved** by an owner or admin before the Sales Agent may use it.

**Facts** are short, structured statements about the company ("Industry: Home textiles", "Contact: +998 …"). They come from two places:
- the **business profile** in the Sales configuration — saved by an owner or admin and **approved automatically**;
- **extraction** from sources — the server uses a language model to propose facts from each source. Extracted facts start as **proposed** and need approval. If the language model is unavailable, no facts are extracted (the source still works as a source).

A person can also **edit** a fact; an edited fact becomes approved with the highest authority.

The **Company Core** is a compiled profile built from approved facts (company name, industry, description, products and services, target customers, contacts, …). It is what the agent treats as its baseline knowledge about the company, and what the coverage score (health) measures.

**What "approved" means:**
- a **source** is approved when `approvalStatus` is `approved`;
- a **fact** is approved when `status` is `approved`.

**What the live Sales Agent uses** when it answers a customer:
- sources that are approved **and** enabled (`activeState: "active"`) **and** processed (`extractionStatus: "ready"`, `state: "ready"`);
- facts that are approved, within their `validFrom`/`validUntil` window (if set), and whose source (if any) is still enabled — through the Company Core.

Nothing else is used as company knowledge: unapproved, disabled, failed or deleted sources are ignored, and so are proposed, rejected or disabled facts. When no approved knowledge supports an answer, the agent hands the conversation to the team instead of guessing.

The Company Core is recompiled whenever approved knowledge changes: a fact is edited, approved, rejected or disabled; a source is approved, unapproved, enabled, disabled or deleted; or the business profile is saved. Refetch core, health and summary after any of these actions.

## 3. Who can do what

Captured with the seed's owner, member and viewer; admin has the same permissions as owner for everything here.

| Action | Owner | Admin | Member | Viewer |
|---|---|---|---|---|
| List sources, get one, search | yes | yes | yes | yes |
| Add text / Q&A / file / company text, website or Instagram import | yes | yes | 403 | 403 |
| Edit, approve, unapprove, enable, disable, re-process, delete a source | yes | yes | 403 | 403 |
| Re-sync (rebuild) | yes | yes | 403 | 403 |
| List facts, list conflicts | yes | yes | yes | yes |
| Edit, approve, reject, disable a fact | yes | yes | 403 | 403 |
| Core, health, summary, readiness | yes | yes | yes | yes |
| Knowledge test (HTTP and socket) | yes | yes | yes | 403 |

The 403 body (captured, member adding a source):

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Permission 'sales_operator.configuration.manage' is required",
    "requestId": "6718fc25-087f-4d9f-aab4-f1f08ad90ace",
    "retryable": false
  }
}
```

Permission names, if you show or check them: reading needs `workspace.read`; changing knowledge needs `sales_operator.configuration.manage`; the knowledge test needs `sales_operator.operator.use`. Hide or disable controls the user cannot use.

## 4. Source statuses

A source has five status fields:

| Field | Values | Meaning |
|---|---|---|
| `state` | `processing`, `ready`, `needs_review`, `disabled`, `failed` | Overall state. `ready` means live (approved, enabled, processed). |
| `extractionStatus` | `pending`, `processing`, `ready`, `failed` | Reading and indexing the content. |
| `approvalStatus` | `pending_review`, `approved`, `draft`, `rejected` | Review. The current API only sets `pending_review` and `approved`; `draft` appears only on old or seeded data; `rejected` is not produced today. |
| `activeState` | `active`, `archived` | Enabled or disabled. `archived` = disabled. |
| `companyExtraction.status` | `not_started`, `processing`, `ready`, `failed` | Fact extraction from this source (needs the language model). Independent of whether the source itself can be used. |

**How they change** (captured on one text source; `companyExtraction.status` stayed `failed` throughout because the language model was blocked):

| Action | Response | state | extractionStatus | approvalStatus | activeState | sourceVersion |
|---|---|---|---|---|---|---|
| add | 201 | `needs_review` | `ready` | `pending_review` | `active` | 1 |
| approve | 200 | `ready` | `ready` | `approved` | `active` | 1 |
| edit while approved | 200 | `needs_review` | `ready` | `pending_review` | `active` | 2 |
| approve again | 200 | `ready` | `ready` | `approved` | `active` | 2 |
| unapprove | 200 | `needs_review` | `ready` | `pending_review` | `active` | 2 |
| disable | 200 | `disabled` | `ready` | `pending_review` | `archived` | 2 |
| approve while disabled | 200 | `disabled` | `ready` | `approved` | `archived` | 2 |
| enable | 200 | `ready` | `ready` | `approved` | `active` | 2 |
| re-process | 200 | `ready` | `ready` | `approved` | `active` | 2 |
| edit unchanged | 200 | `ready` | `ready` | `approved` | `active` | 2 |
| rename (title only) | 200 | `ready` | `ready` | `approved` | `active` | 2 |
| delete | 204 | — (the source and its passages and facts are removed) | | | | |

Rules behind the table:
- **Add** (text, Q&A, file, company text, imports): the request returns after processing. A source that processed correctly comes back as `needs_review` / `pending_review`; one that could not be processed returns an error (and is stored as `failed` only if it got as far as being created — see the errors of each route).
- **Approve / unapprove** change `approvalStatus`; `state` follows (`ready` or `needs_review`) unless the source is disabled, in which case it stays `disabled`. Approve and unapprove return `409 KNOWLEDGE_NOT_APPROVED` while the source is processing or failed.
- **Disable / enable** change `activeState`; enabling returns to `ready` if approved, else `needs_review`. Not allowed while processing or failed (`409 KNOWLEDGE_SOURCE_STATE_INVALID`).
- **Edit** with new content: new `sourceVersion`, re-indexed, and **back to `pending_review`** (see [11](#11-editing-an-approved-source)). Edit with identical content changes nothing (still approved if it was). A title-only edit saves the new title and keeps the review state and `sourceVersion`.
- **Re-process** re-reads the stored content; review state is kept.
- **Delete** removes the source, its passages and its facts.

**Recommended display status** — check in this order, first match wins:

| Display | Condition |
|---|---|
| Processing | `state` is `processing` or `extractionStatus` is `processing` or `pending` |
| Failed | `state` is `failed` or `extractionStatus` is `failed` — show `processingError.message` |
| Disabled | `activeState` is `archived` (or `state` is `disabled`) |
| Rejected | `approvalStatus` is `rejected` |
| Needs review | `approvalStatus` is `pending_review` or `draft` |
| Live | `approvalStatus` is `approved` and `activeState` is `active` and `extractionStatus` is `ready` |

As code (uses the types from `frontend-types.ts`):

```ts
function knowledgeDisplayStatus(source: KnowledgeSource): KnowledgeDisplayStatus {
  if (source.state === 'processing' || source.extractionStatus === 'processing' || source.extractionStatus === 'pending') return 'processing';
  if (source.state === 'failed' || source.extractionStatus === 'failed') return 'failed';
  if (source.activeState === 'archived' || source.state === 'disabled') return 'disabled';
  if (source.approvalStatus === 'rejected') return 'rejected';
  if (source.approvalStatus === 'approved' && source.extractionStatus === 'ready') return 'live';
  return 'needs_review';
}
```

Show fact extraction separately, for example a small note "Facts not extracted" when `companyExtraction.status` is `failed`, with a re-process action.

**How long processing takes, and polling.** Adding and editing are synchronous: the response arrives when the source is indexed and, when the language model is available, after fact extraction for that source. Locally (no language model) this took 15–160 ms for text and Q&A and under 1 s for files. In production, embeddings and fact extraction run inside the request, so expect **a few seconds, occasionally tens of seconds (contract)**; use a request timeout of at least 60 s and show a spinner. **No polling is needed** — use the response, then refetch the list. `processing` is only visible if you load the list while another person's request is still running.

## 5. Routes: sources

All source objects have the same shape ("KnowledgeSource" in the types). `GET` one also includes `content` and `provenance`.


### 5.1 List sources

`GET /api/v1/workspaces/{workspaceId}/sales-operator/knowledge` — permission: everyone (`workspace.read`)

No body. Returns all sources, newest first, without content.

Response `200`

```json
{
  "sources": [
    {
      "id": "6abfccce75b8bc4fdca784a9",
      "sourceType": "text",
      "sourceFormat": "plain_text",
      "state": "needs_review",
      "sourceVersion": 1,
      "contentHash": "4db2ec5f81524158deba54b966a0d45d485399fa8228f8416e55284f20ef8ddf",
      "extractionStatus": "ready",
      "approvalStatus": "pending_review",
      "activeState": "active",
      "title": "Product colours",
      "file": null,
      "pageCount": 1,
      "chunkCount": 1,
      "embedding": {
        "model": "ydeck-local-hash-v1",
        "dimensions": 256
      },
      "companyExtraction": {
        "status": "failed",
        "version": 0,
        "provider": null,
        "model": null,
        "factCount": 0,
        "completedAt": "2026-10-02T15:25:02.099Z",
        "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
      },
      "processingError": null,
      "approvedAt": null,
      "processedAt": "2026-10-02T15:25:02.060Z",
      "disabledAt": null,
      "lastIndexedAt": "2026-10-02T15:25:02.060Z",
      "createdAt": "2026-10-02T15:25:02.042Z",
      "updatedAt": "2026-10-02T15:25:02.099Z"
    }
  ]
}
```

(Trimmed to the first source, one of the development seed's sources. `companyExtraction.status` is `failed` because the language model was unreachable; see [14](#14-local-development).)

Errors: `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.2 Add text

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge` — permission: owner, admin

| Field | Type | Required | Rules |
|---|---|---|---|
| `sourceType` | string | yes | `"text_note"` for pasted text. Also accepted and stored the same way: `"text"`, `"product"`, `"service"`, `"pricing"`, `"business_policy"` (all become `sourceType: "text"`). |
| `title` | string | yes | 1–240 characters after trimming |
| `text` | string | yes | 1–250,000 characters after trimming |

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge`

```json
{
  "sourceType": "text_note",
  "title": "Opening hours",
  "text": "We are open Monday to Saturday, 9:00 to 19:00 Tashkent time. Closed on Sundays."
}
```

Response `201`

```json
{
  "id": "6abfc5a0de10265c86bd3781",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "needs_review",
  "sourceVersion": 1,
  "contentHash": "426e72d670a8359ecd5f3a3d9936716a6976461ef971e5e3fe8b46b97031171d",
  "extractionStatus": "ready",
  "approvalStatus": "pending_review",
  "activeState": "active",
  "title": "Opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:24.172Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": null,
  "processedAt": "2026-10-02T14:54:24.138Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:24.138Z",
  "createdAt": "2026-10-02T14:54:24.066Z",
  "updatedAt": "2026-10-02T14:54:24.172Z"
}
```

Errors: `400 BAD_REQUEST` (missing/empty field, unknown field), `400 KNOWLEDGE_CONTENT_INVALID` (text empty after cleaning or over 250,000 characters), `400 KNOWLEDGE_FILE_INVALID` (a file type such as `"pdf"` was sent here — use upload), `422 KNOWLEDGE_PROCESSING_FAILED` (could not be indexed), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

**Duplicates:** adding content identical to an existing source returns that existing source with `201` instead of creating a new one (captured). Compare the returned `id` with your list to tell the user "This content already exists".

### 5.3 Add Q&A

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge` — permission: owner, admin

| Field | Type | Required | Rules |
|---|---|---|---|
| `sourceType` | string | yes | `"faq"` (or `"qa"`) — stored as `sourceType: "qa"` |
| `title` | string | yes | 1–240 characters |
| `entries` | array | yes | 1–200 entries |
| `entries[].question` | string | yes | 1–1,000 characters |
| `entries[].answer` | string | yes | 1–5,000 characters |
| `entries[].language` | string | no | `"uz"`, `"uz-Latn"`, `"uz-Cyrl"`, `"ru"`, `"en"`, `"zh"` |
| `entries[].section` | string | no | 1–240 characters |

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge`

```json
{
  "sourceType": "faq",
  "title": "Payment FAQ",
  "entries": [
    {
      "question": "Which payment methods do you accept?",
      "answer": "Cash, Uzcard, Humo and bank transfer.",
      "language": "en"
    },
    {
      "question": "Можно оплатить картой?",
      "answer": "Да, Uzcard и Humo.",
      "language": "ru",
      "section": "Оплата"
    }
  ]
}
```

Response `201`

```json
{
  "id": "6abfc5a0de10265c86bd3784",
  "sourceType": "qa",
  "sourceFormat": "qa",
  "state": "needs_review",
  "sourceVersion": 1,
  "contentHash": "de5d1dd14f18ba574f235ef7239cf0ff34c7f55a38cb1bf01159c5cbf575b74f",
  "extractionStatus": "ready",
  "approvalStatus": "pending_review",
  "activeState": "active",
  "title": "Payment FAQ",
  "file": null,
  "pageCount": 2,
  "chunkCount": 2,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:24.305Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": null,
  "processedAt": "2026-10-02T14:54:24.294Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:24.295Z",
  "createdAt": "2026-10-02T14:54:24.284Z",
  "updatedAt": "2026-10-02T14:54:24.305Z"
}
```

Errors: `400 BAD_REQUEST` (field rules, unknown field in an entry), `400 KNOWLEDGE_CONTENT_INVALID` (no entries, more than 200, or an entry empty after cleaning), `422 KNOWLEDGE_PROCESSING_FAILED`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text). Duplicates behave as in 5.2.

### 5.4 Upload a file

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/upload` — permission: owner, admin

`multipart/form-data` with:

| Field | Type | Required | Rules |
|---|---|---|---|
| `file` | file | yes | exactly one PDF, DOCX or TXT, 1 byte to 10 MB — see [12. File upload rules](#12-file-upload-rules) |
| `title` | text | no | 1–240 characters; default: the file name without extension |

No other form fields are accepted. Do not set `Content-Type` yourself; let the browser set the multipart boundary.

Request: `POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/upload` with form fields `title=Warranty terms` and `file=warranty.txt` (text/plain, 69 bytes).

Response `201`

```json
{
  "id": "6abfc5a0de10265c86bd3789",
  "sourceType": "file",
  "sourceFormat": "txt",
  "state": "needs_review",
  "sourceVersion": 1,
  "contentHash": "6107f672375daba1973dfeea3b8fd5a9a63746849bd2be852478151147d03f06",
  "extractionStatus": "ready",
  "approvalStatus": "pending_review",
  "activeState": "active",
  "title": "Warranty terms",
  "file": {
    "filename": "warranty.txt",
    "mimeType": "text/plain",
    "sizeBytes": 69
  },
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:24.412Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": null,
  "processedAt": "2026-10-02T14:54:24.401Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:24.401Z",
  "createdAt": "2026-10-02T14:54:24.395Z",
  "updatedAt": "2026-10-02T14:54:24.412Z"
}
```

Errors: see [12. File upload rules](#12-file-upload-rules) for every file error; plus `422 KNOWLEDGE_PROCESSING_FAILED`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text). Duplicate content returns the existing source (`201`).

### 5.5 Add company text

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/ingest/manual` — permission: owner, admin

For longer "about us" text meant mainly for fact extraction. Creates a text source and extracts facts from it.

| Field | Type | Required | Rules |
|---|---|---|---|
| `text` | string | yes | 1–250,000 characters |
| `title` | string | no | 1–240 characters; default "Manual company information" |

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/ingest/manual`

```json
{
  "title": "About us",
  "text": "Seed Shop sells home textiles in Uzbekistan. We deliver across the country. We do not sell furniture."
}
```

Response `201`

```json
{
  "source": {
    "id": "6abfc5a1de10265c86bd378c",
    "sourceType": "text",
    "sourceFormat": "plain_text",
    "state": "needs_review",
    "sourceVersion": 1,
    "contentHash": "c09ba4d931e8521b302f063bb16873c2e08d23ae48521ac9074e7b2f535027d3",
    "extractionStatus": "ready",
    "approvalStatus": "pending_review",
    "activeState": "active",
    "title": "About us",
    "file": null,
    "pageCount": 1,
    "chunkCount": 1,
    "embedding": {
      "model": "ydeck-local-hash-v1",
      "dimensions": 256
    },
    "companyExtraction": {
      "status": "failed",
      "version": 0,
      "provider": null,
      "model": null,
      "factCount": 0,
      "completedAt": "2026-10-02T14:54:25.369Z",
      "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
    },
    "processingError": null,
    "approvedAt": null,
    "processedAt": "2026-10-02T14:54:25.333Z",
    "disabledAt": null,
    "lastIndexedAt": "2026-10-02T14:54:25.334Z",
    "createdAt": "2026-10-02T14:54:25.288Z",
    "updatedAt": "2026-10-02T14:54:25.369Z"
  }
}
```

Errors: as 5.2. The source is created even when fact extraction fails (`companyExtraction.status: "failed"`).

### 5.6 Website import

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/imports/website` — permission: owner, admin

Reads up to 8 pages of a public website (same site only) and stores them as one text source titled "Website: <host>".

| Field | Type | Required | Rules |
|---|---|---|---|
| `url` | string | yes | absolute `http://` or `https://` URL, at most 2,000 characters; no user/password; port 80 or 443 only; must resolve to a public address |
| `pageLimit` | integer | no | 1–8, default 8 |

Each page must be HTML, at most 1 MB, at most 3 redirects, staying on the same site.

Success (contract):

```json
{
  "source": {
    "id": "6abfc5a1de10265c86bd3790",
    "sourceType": "text",
    "sourceFormat": "plain_text",
    "state": "needs_review",
    "approvalStatus": "pending_review",
    "title": "Website: example.com"
  },
  "pageCount": 3
}
```

(`source` is a full KnowledgeSource.) Captured with the network blocked:

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/imports/website`

```json
{
  "url": "https://example.com",
  "pageLimit": 2
}
```

Response `422`

```json
{
  "error": {
    "code": "COMPANY_WEBSITE_IMPORT_FAILED",
    "message": "The company website could not be imported safely.",
    "details": {
      "retryable": true,
      "correlationId": "company-website-fetch"
    },
    "requestId": "75b85341-ecdd-4a54-8097-cfa01de3e0c9",
    "retryable": false
  }
}
```

Captured with a local address:

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/imports/website`

```json
{
  "url": "http://localhost:3000"
}
```

Response `400`

```json
{
  "error": {
    "code": "COMPANY_WEBSITE_IMPORT_INVALID",
    "message": "The company website URL is not a supported public address.",
    "details": {
      "retryable": false,
      "correlationId": "company-website-url"
    },
    "requestId": "eb0f243a-8f55-46d3-b1f3-b3eed7dc8dfb",
    "retryable": false
  }
}
```

Errors: `400 BAD_REQUEST` (not a URL, `pageLimit` out of range), `400 COMPANY_WEBSITE_IMPORT_INVALID` (not public, wrong scheme/port, credentials in the URL, redirect to another site), `422 COMPANY_WEBSITE_IMPORT_FAILED` (unreachable, not HTML, too large, too many redirects, no readable text — retryable), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.7 Instagram import

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/imports/instagram` — permission: owner, admin

Reads captions of the connected Instagram account's own posts and stores them as one text source.

| Field | Type | Required | Rules |
|---|---|---|---|
| `connectionId` | string | yes | id of an **active** Instagram channel (from `GET /channels`) |
| `limit` | integer | no | 1–100 posts, default 50 |

`INSTAGRAM_KNOWLEDGE_UNAVAILABLE` has two meanings, told apart by the status: `409` means there is nothing to import with this connection (do not retry), `503` means Instagram is temporarily unreachable (try again later).

Success (contract):

```json
{
  "source": {
    "id": "6abfc5a1de10265c86bd3791",
    "sourceType": "text",
    "sourceFormat": "plain_text",
    "state": "needs_review",
    "approvalStatus": "pending_review",
    "title": "Instagram captions"
  },
  "postCount": 24
}
```

Captured with an unknown connection:

Response `409`

```json
{
  "error": {
    "code": "INSTAGRAM_NOT_CONNECTED",
    "message": "Instagram is not connected for this workspace.",
    "details": {
      "retryable": false,
      "remediation": "Connect or reconnect the Instagram Professional account.",
      "correlationId": "2e69c608-6f7b-475f-bbcf-593481fd5fad"
    },
    "requestId": "2e69c608-6f7b-475f-bbcf-593481fd5fad",
    "retryable": false
  }
}
```

Captured with Meta unreachable:

Response `503`

```json
{
  "error": {
    "code": "INSTAGRAM_KNOWLEDGE_UNAVAILABLE",
    "message": "Instagram is temporarily unavailable.",
    "details": {
      "retryable": true,
      "remediation": "Try the Instagram import again shortly.",
      "correlationId": "baa26143-e9ed-46d6-a779-675fe85a3a8e"
    },
    "requestId": "baa26143-e9ed-46d6-a779-675fe85a3a8e",
    "retryable": true
  }
}
```

Errors: `400 BAD_REQUEST`, `409 INSTAGRAM_NOT_CONNECTED` (no active Instagram channel with that id), `409 INSTAGRAM_KNOWLEDGE_UNAVAILABLE` (no captions, or the connection lacks media access — not retryable), `503 INSTAGRAM_KNOWLEDGE_UNAVAILABLE` (Instagram could not be reached, was rate-limited or answered unexpectedly — retryable), `409 INSTAGRAM_TOKEN_EXPIRED` / `409 INSTAGRAM_TOKEN_INVALID` (reconnect Instagram), `403 INSTAGRAM_PERMISSION_MISSING` (reconnect and approve all permissions), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.8 Get one source

`GET /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/{sourceId}` — permission: everyone

Returns the source with `content` (`{ "text": ... }` for text, `{ "entries": [...] }` for Q&A; `null` for files) and `provenance` (`origin`: `pasted_text`, `manual_qa`, `upload`, `website`, `instagram`, …).

Response `200`

```json
{
  "id": "6abfc5a0de10265c86bd3781",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "needs_review",
  "sourceVersion": 1,
  "contentHash": "426e72d670a8359ecd5f3a3d9936716a6976461ef971e5e3fe8b46b97031171d",
  "extractionStatus": "ready",
  "approvalStatus": "pending_review",
  "activeState": "active",
  "title": "Opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:24.172Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": null,
  "processedAt": "2026-10-02T14:54:24.138Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:24.138Z",
  "createdAt": "2026-10-02T14:54:24.066Z",
  "updatedAt": "2026-10-02T14:54:24.172Z",
  "content": {
    "text": "We are open Monday to Saturday, 9:00 to 19:00 Tashkent time. Closed on Sundays."
  },
  "provenance": {
    "origin": "pasted_text"
  }
}
```

Errors: `404 KNOWLEDGE_SOURCE_NOT_FOUND`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.9 Edit a source

`PUT /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/{sourceId}` — permission: owner, admin

Text and Q&A sources only. Send only what changes.

| Field | Type | Required | Rules |
|---|---|---|---|
| `title` | string | no | 1–240 characters |
| `text` | string | no | text sources: 1–250,000 characters |
| `entries` | array | no | Q&A sources: 1–500 entries in the request (the server accepts at most 200 after cleaning) |

If the content changes, the source gets a new `sourceVersion` and goes **back to review** (see [11](#11-editing-an-approved-source)). If only the title changes, the title is saved and the source keeps its review state and `sourceVersion` (captured below). If nothing changes, the source is returned unchanged.

`PUT /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/6abfc5a0de10265c86bd3781`

```json
{
  "title": "Opening hours",
  "text": "We are open Monday to Saturday, 9:00 to 20:00 Tashkent time. Closed on Sundays."
}
```

Response `200`

```json
{
  "id": "6abfc5a0de10265c86bd3781",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "needs_review",
  "sourceVersion": 2,
  "contentHash": "761b13a422bca2eb081593c4ac54d601f3e82afc6f5839cca3842c1b28861e9e",
  "extractionStatus": "ready",
  "approvalStatus": "pending_review",
  "activeState": "active",
  "title": "Opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:26.073Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": null,
  "processedAt": "2026-10-02T14:54:26.063Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:26.063Z",
  "createdAt": "2026-10-02T14:54:24.066Z",
  "updatedAt": "2026-10-02T14:54:26.073Z"
}
```

Rename only (the source was approved before):

`PUT /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/6abfcccf75b8bc4fdca784ea`

```json
{
  "title": "Shop opening hours"
}
```

Response `200`

```json
{
  "id": "6abfcccf75b8bc4fdca784ea",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "ready",
  "sourceVersion": 2,
  "contentHash": "761b13a422bca2eb081593c4ac54d601f3e82afc6f5839cca3842c1b28861e9e",
  "extractionStatus": "ready",
  "approvalStatus": "approved",
  "activeState": "active",
  "title": "Shop opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T15:25:08.023Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": "2026-10-02T15:25:07.838Z",
  "processedAt": "2026-10-02T15:25:07.926Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T15:25:07.926Z",
  "createdAt": "2026-10-02T15:25:03.384Z",
  "updatedAt": "2026-10-02T15:25:08.023Z"
}
```

Errors: `400 BAD_REQUEST`, `400 KNOWLEDGE_CONTENT_INVALID` (empty, too long, or identical to **another** source), `404 KNOWLEDGE_SOURCE_NOT_FOUND`, `409 KNOWLEDGE_SOURCE_STATE_INVALID` (uploaded files cannot be edited — delete and upload again; captured below), `422 KNOWLEDGE_PROCESSING_FAILED`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

Response `409`

```json
{
  "error": {
    "code": "KNOWLEDGE_SOURCE_STATE_INVALID",
    "message": "The knowledge source cannot perform this transition.",
    "details": {
      "retryable": false,
      "correlationId": "29fcb9d1-81c9-4b91-afaa-3ca26884c50c"
    },
    "requestId": "29fcb9d1-81c9-4b91-afaa-3ca26884c50c",
    "retryable": false
  }
}
```

### 5.10 Approve / unapprove

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/{sourceId}/approve` and `…/unapprove` — permission: owner, admin

Send an empty JSON body `{}` or no body.

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/6abfc5a0de10265c86bd3781/approve`

```json
{}
```

Response `200`

```json
{
  "id": "6abfc5a0de10265c86bd3781",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "ready",
  "sourceVersion": 1,
  "contentHash": "426e72d670a8359ecd5f3a3d9936716a6976461ef971e5e3fe8b46b97031171d",
  "extractionStatus": "ready",
  "approvalStatus": "approved",
  "activeState": "active",
  "title": "Opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:24.172Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": "2026-10-02T14:54:25.811Z",
  "processedAt": "2026-10-02T14:54:24.138Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:24.138Z",
  "createdAt": "2026-10-02T14:54:24.066Z",
  "updatedAt": "2026-10-02T14:54:25.811Z"
}
```

Errors: `404 KNOWLEDGE_SOURCE_NOT_FOUND` (captured below), `409 KNOWLEDGE_NOT_APPROVED` (source still processing or failed), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

Response `404`

```json
{
  "error": {
    "code": "KNOWLEDGE_SOURCE_NOT_FOUND",
    "message": "The knowledge source was not found.",
    "details": {
      "retryable": false,
      "correlationId": "fa28a52a-fc92-4bf5-b2ea-1361db42dfd0"
    },
    "requestId": "fa28a52a-fc92-4bf5-b2ea-1361db42dfd0",
    "retryable": false
  }
}
```

### 5.11 Enable / disable

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/{sourceId}/enable` and `…/disable` — permission: owner, admin

No body. A disabled source keeps its review state; enabling returns it to `ready` (if approved) or `needs_review`.

Response `200`

```json
{
  "id": "6abfc5a0de10265c86bd3781",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "disabled",
  "sourceVersion": 2,
  "contentHash": "761b13a422bca2eb081593c4ac54d601f3e82afc6f5839cca3842c1b28861e9e",
  "extractionStatus": "ready",
  "approvalStatus": "pending_review",
  "activeState": "archived",
  "title": "Opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:26.073Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": null,
  "processedAt": "2026-10-02T14:54:26.063Z",
  "disabledAt": "2026-10-02T14:54:26.203Z",
  "lastIndexedAt": "2026-10-02T14:54:26.063Z",
  "createdAt": "2026-10-02T14:54:24.066Z",
  "updatedAt": "2026-10-02T14:54:26.204Z"
}
```

Errors: `404 KNOWLEDGE_SOURCE_NOT_FOUND`, `409 KNOWLEDGE_SOURCE_STATE_INVALID` (processing or failed), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.12 Re-process

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/{sourceId}/reprocess` — permission: owner, admin

No body. Re-reads and re-indexes the stored content and retries fact extraction. Use it after a failure or when `companyExtraction.status` is `failed`.

Response `200`

```json
{
  "id": "6abfc5a0de10265c86bd3781",
  "sourceType": "text",
  "sourceFormat": "plain_text",
  "state": "ready",
  "sourceVersion": 2,
  "contentHash": "761b13a422bca2eb081593c4ac54d601f3e82afc6f5839cca3842c1b28861e9e",
  "extractionStatus": "ready",
  "approvalStatus": "approved",
  "activeState": "active",
  "title": "Opening hours",
  "file": null,
  "pageCount": 1,
  "chunkCount": 1,
  "embedding": {
    "model": "ydeck-local-hash-v1",
    "dimensions": 256
  },
  "companyExtraction": {
    "status": "failed",
    "version": 0,
    "provider": null,
    "model": null,
    "factCount": 0,
    "completedAt": "2026-10-02T14:54:26.305Z",
    "errorCode": "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"
  },
  "processingError": null,
  "approvedAt": "2026-10-02T14:54:26.230Z",
  "processedAt": "2026-10-02T14:54:26.294Z",
  "disabledAt": null,
  "lastIndexedAt": "2026-10-02T14:54:26.294Z",
  "createdAt": "2026-10-02T14:54:24.066Z",
  "updatedAt": "2026-10-02T14:54:26.305Z"
}
```

Errors: `404 KNOWLEDGE_SOURCE_NOT_FOUND`, `422 KNOWLEDGE_PROCESSING_FAILED` (the source is then `failed`), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.13 Delete

`DELETE /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/{sourceId}` — permission: owner, admin

No body. Removes the source, its passages and the facts extracted from it.

Response `204` with an empty body (captured). Deleting again:

Response `404`

```json
{
  "error": {
    "code": "KNOWLEDGE_SOURCE_NOT_FOUND",
    "message": "The knowledge source was not found.",
    "details": {
      "retryable": false,
      "correlationId": "527e4450-f24a-4287-aef3-f83667392a50"
    },
    "requestId": "527e4450-f24a-4287-aef3-f83667392a50",
    "retryable": false
  }
}
```

Errors: `404 KNOWLEDGE_SOURCE_NOT_FOUND`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.14 Re-sync everything (rebuild)

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/rebuild` — permission: owner, admin

Re-extracts facts from processed sources and recompiles the Company Core.

| Field | Type | Required | Rules |
|---|---|---|---|
| `sourceIds` | string[] | no | up to 500 ids; default: all processed sources |

Success (contract):

```json
{
  "core": {
    "companyName": "Seed Shop",
    "industry": "Home textiles retail",
    "completeness": {
      "score": 57,
      "missing": [
        "targetCustomers",
        "valuePropositions",
        "faqDetailKnowledge"
      ],
      "approvedFactCount": 7,
      "sourceCount": 2
    },
    "snapshotVersion": 3
  },
  "sources": [
    {
      "sourceId": "6abfc5a0de10265c86bd3781",
      "skipped": false,
      "candidateFactCount": 3,
      "conflictCount": 0
    },
    {
      "sourceId": "6abfc5a0de10265c86bd3784",
      "skipped": true,
      "candidateFactCount": 0,
      "conflictCount": 0
    },
    {
      "sourceId": "6abfc5a1de10265c86bd378c",
      "skipped": false,
      "candidateFactCount": 0,
      "conflictCount": 0,
      "errorCode": "COMPANY_KNOWLEDGE_MODEL_OUTPUT_INVALID"
    }
  ]
}
```

(`core` is a full CompanyCore — see 7.1.) `skipped: true` means the source was already extracted and has not changed. When some sources fail, the response is still `200` and each failed entry has an `errorCode` (`COMPANY_KNOWLEDGE_EXTRACTION_FAILED`, `COMPANY_KNOWLEDGE_MODEL_OUTPUT_INVALID`, …).

When the language model is unavailable for **every** source that needed extraction, the response is a retryable `503`. The Company Core is still recompiled from the facts already approved, and all sources stay searchable. Captured with the language model unreachable:

Response `503`

```json
{
  "error": {
    "code": "COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE",
    "message": "Company knowledge extraction is temporarily unavailable.",
    "details": {
      "retryable": true,
      "remediation": "Try the re-sync again shortly. Sources stay searchable meanwhile.",
      "correlationId": "d439af1e-484b-4277-8e77-6c2127defad4"
    },
    "requestId": "d439af1e-484b-4277-8e77-6c2127defad4",
    "retryable": true
  }
}
```

Errors: `400 BAD_REQUEST`, `503 COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE` (language model unavailable — retryable; tell the user to try again later), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 5.15 Search

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/search` — permission: everyone

Searches **approved, enabled** sources only — the same knowledge the agent uses. Useful for "find in knowledge" and for checking whether something is covered.

| Field | Type | Required | Rules |
|---|---|---|---|
| `query` | string | yes | 1–4,000 characters |
| `topK` | integer | no | 1–10, default 5 |

`POST /api/v1/workspaces/{workspaceId}/sales-operator/knowledge/search`

```json
{
  "query": "opening hours Saturday",
  "topK": 3
}
```

Response `200`

```json
{
  "query": "opening hours Saturday",
  "results": [
    {
      "chunkId": "6abfc5a0de10265c86bd3782",
      "sourceId": "6abfc5a0de10265c86bd3781",
      "sourceTitle": "Opening hours",
      "text": "We are open Monday to Saturday, 9:00 to 19:00 Tashkent time. Closed on Sundays.",
      "score": 0.333333,
      "method": "semantic",
      "metadata": {
        "pageNumber": 1,
        "section": null,
        "question": null,
        "sourceFormat": "plain_text",
        "sourceType": "manual_text"
      }
    }
  ]
}
```

`score` is 0–1; `method` is `semantic` or `keyword`; `metadata.sourceType` is `manual_text`, `manual_qa`, `file`, `website` or `instagram`; `metadata.question` is set for Q&A passages, `pageNumber` for files. No match:

Response `200`

```json
{
  "query": "opening hours Saturday",
  "results": []
}
```

Errors: `400 BAD_REQUEST`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

## 6. Routes: facts

### 6.1 List facts

`GET /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/facts` — permission: everyone

Query (both optional): `status` = `proposed` | `approved` | `rejected` | `disabled`; `category` = one of the 20 categories in [10](#10-type-and-value-mappings). Unknown values return `400 BAD_REQUEST`.

`GET /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/facts`

Response `200`

```json
{
  "facts": [
    {
      "id": "6abfc5a2035f3eda0f8dadd1",
      "sourceId": null,
      "sourceType": "business_profile",
      "category": "industry",
      "key": "industry",
      "value": "Home textiles retail",
      "evidence": {
        "excerpt": "Business Profile: industry",
        "reference": "sales_operator.business_profile",
        "pageNumber": null,
        "section": null,
        "sourceUrl": null,
        "publishedAt": null
      },
      "confidence": 1,
      "status": "approved",
      "authorityLevel": 90,
      "timeSensitive": false,
      "validFrom": null,
      "validUntil": null,
      "manuallyEdited": false,
      "extractedAt": "2026-10-02T14:54:26.803Z",
      "approvedAt": "2026-10-02T14:54:26.803Z",
      "updatedAt": "2026-10-02T14:54:26.803Z"
    }
  ]
}
```

(Trimmed to one fact. These facts came from the business profile, so they are approved with authority 90.) `authorityLevel`: 100 = edited by a person, 90 = business profile, lower = extracted by the language model. `confidence` is 0–1. `evidence.excerpt` is the text the fact came from.

Errors: `400 BAD_REQUEST`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 6.2 Conflicts

`GET /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/conflicts` — permission: everyone

No body. A conflict is created when a newly extracted fact disagrees with an existing one. It is resolved automatically when the newer ("incoming") fact is approved, rejected or disabled.

Response `200`

```json
{
  "conflicts": []
}
```

A conflict (contract):

```json
{
  "conflicts": [
    {
      "id": "6abfc5a2035f3eda0f8dade9",
      "incomingFactId": "6abfc5a2035f3eda0f8dade3",
      "conflictingFactId": "6abfc5a2035f3eda0f8dadd5",
      "category": "contact",
      "key": "phone",
      "conflictType": "value_mismatch",
      "status": "open",
      "resolution": null,
      "createdAt": "2026-10-02T14:54:27.000Z"
    }
  ]
}
```

Errors: `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 6.3 Edit, approve, reject or disable a fact

`PATCH /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/facts/{factId}` · `POST …/facts/{factId}/approve` · `…/reject` · `…/disable` — permission: owner, admin

**Edit** (`PATCH`) — at least one of:

| Field | Type | Rules |
|---|---|---|
| `key` | string | 1–160 characters |
| `value` | string | 1–4,000 characters |
| `timeSensitive` | boolean | |
| `validFrom` | string (date-time) or null | |
| `validUntil` | string (date-time) or null | |
| `sourceRecommendationId` | string | optional link to a recommendation (1–120) |

An edited fact becomes **approved** with authority 100 and `manuallyEdited: true`.

**Approve / reject / disable** (`POST`) — body optional: `{ "sourceRecommendationId": "..." }` or nothing. Any status can move to any other.

Captured — editing a business-profile fact:

`PATCH /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/facts/6abfccd4035f3eda0f8fa5f5`

```json
{
  "value": "Home textiles retail and wholesale"
}
```

Response `200`

```json
{
  "id": "6abfccd4035f3eda0f8fa5f5",
  "sourceId": null,
  "sourceType": "business_profile",
  "category": "industry",
  "key": "industry",
  "value": "Home textiles retail and wholesale",
  "evidence": {
    "excerpt": "Business Profile: industry",
    "reference": "sales_operator.business_profile",
    "pageNumber": null,
    "section": null,
    "sourceUrl": null,
    "publishedAt": null
  },
  "confidence": 1,
  "status": "approved",
  "authorityLevel": 100,
  "timeSensitive": false,
  "validFrom": null,
  "validUntil": null,
  "manuallyEdited": true,
  "extractedAt": "2026-10-02T15:25:08.561Z",
  "approvedAt": "2026-10-02T15:25:08.681Z",
  "updatedAt": "2026-10-02T15:25:08.682Z"
}
```

Approve, reject and disable return the same shape with the new `status` (captured: `disabled`, then `rejected`, then `approved`; `approvedAt` is set only while approved). The Company Core has already been recompiled when the response arrives; refetch core, health and summary.

Unknown fact:

Response `404`

```json
{
  "error": {
    "code": "COMPANY_KNOWLEDGE_FACT_NOT_FOUND",
    "message": "The company knowledge fact was not found.",
    "details": {
      "retryable": false,
      "correlationId": "57083393-e0ce-4f4b-8192-ed42405e77ab"
    },
    "requestId": "57083393-e0ce-4f4b-8192-ed42405e77ab",
    "retryable": false
  }
}
```

Errors: `400 BAD_REQUEST` (empty edit body, field rules), `400 COMPANY_KNOWLEDGE_FACT_INVALID`, `404 COMPANY_KNOWLEDGE_FACT_NOT_FOUND`, `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

## 7. Routes: coverage and readiness

### 7.1 Company Core

`GET /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/core` — permission: everyone

The compiled profile the agent uses. Lists are strings.

Response `200`

```json
{
  "companyName": "Seed Shop",
  "industry": "Home textiles retail and wholesale",
  "shortDescription": "Bed linen, towels and curtains for homes across Uzbekistan.",
  "longDescription": "Bed linen, towels and curtains for homes across Uzbekistan.",
  "productsAndServices": [],
  "targetCustomers": [],
  "valuePropositions": [],
  "supportedMarkets": [
    "All regions of Uzbekistan"
  ],
  "supportedLanguages": [
    "en",
    "ru",
    "uz"
  ],
  "website": null,
  "socialProfiles": [],
  "contactInformation": [
    "+998 71 000 00 00, hello@seed-shop.example"
  ],
  "integrations": [],
  "keyFacts": [],
  "frequentlyAskedTopics": [],
  "thingsWeDoNotOffer": [],
  "brandVoice": null,
  "salesInstructions": null,
  "completeness": {
    "score": 43,
    "missing": [
      "productsAndServices",
      "targetCustomers",
      "valuePropositions",
      "faqDetailKnowledge"
    ],
    "approvedFactCount": 8,
    "sourceCount": 1
  },
  "snapshotVersion": 5,
  "updatedAt": "2026-10-02T15:25:08.835Z"
}
```

(Captured after saving a business profile, editing the industry fact and disabling, rejecting and re-approving the service-area fact. `snapshotVersion` goes up each time the content changes.)

Errors: `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 7.2 Health (coverage)

`GET /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/health` — permission: everyone

`score` is 0–100: the share of the seven coverage areas that have approved facts. `missing` lists the areas still empty — labels in [10](#10-type-and-value-mappings).

Response `200`

```json
{
  "score": 43,
  "missing": [
    "productsAndServices",
    "targetCustomers",
    "valuePropositions",
    "faqDetailKnowledge"
  ],
  "approvedFactCount": 8,
  "sourceCount": 1
}
```

Errors: `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 7.3 Summary

`GET /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/summary` — permission: everyone

One call for a dashboard card: the core, health, the number of facts waiting for review, open conflicts, and sources whose fact extraction failed.

Response `200`

```json
{
  "core": {
    "companyName": "Seed Shop",
    "industry": "Home textiles retail and wholesale",
    "shortDescription": "Bed linen, towels and curtains for homes across Uzbekistan.",
    "longDescription": "Bed linen, towels and curtains for homes across Uzbekistan.",
    "productsAndServices": [],
    "targetCustomers": [],
    "valuePropositions": [],
    "supportedMarkets": [
      "All regions of Uzbekistan"
    ],
    "supportedLanguages": [
      "en",
      "ru",
      "uz"
    ],
    "website": null,
    "socialProfiles": [],
    "contactInformation": [
      "+998 71 000 00 00, hello@seed-shop.example"
    ],
    "integrations": [],
    "keyFacts": [],
    "frequentlyAskedTopics": [],
    "thingsWeDoNotOffer": [],
    "brandVoice": null,
    "salesInstructions": null,
    "completeness": {
      "score": 43,
      "missing": [
        "productsAndServices",
        "targetCustomers",
        "valuePropositions",
        "faqDetailKnowledge"
      ],
      "approvedFactCount": 8,
      "sourceCount": 1
    },
    "snapshotVersion": 5,
    "updatedAt": "2026-10-02T15:25:08.835Z"
  },
  "health": {
    "score": 43,
    "missing": [
      "productsAndServices",
      "targetCustomers",
      "valuePropositions",
      "faqDetailKnowledge"
    ],
    "approvedFactCount": 8,
    "sourceCount": 1
  },
  "proposedFactCount": 0,
  "conflictCount": 0,
  "extractionFailures": 8
}
```

Errors: `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

### 7.4 Readiness

`GET /api/v1/workspaces/{workspaceId}/sales-operator/runtime/readiness` — permission: everyone

Whether the Sales Agent can start. `checks.approvedKnowledge` is the number of live sources.

Response `200`

```json
{
  "ready": true,
  "issues": [],
  "blocking": [],
  "warnings": [],
  "checks": {
    "packageEnabled": true,
    "configuration": true,
    "activeChannels": 1,
    "approvedKnowledge": 3
  }
}
```

Not ready (contract):

```json
{
  "ready": false,
  "issues": [
    {
      "code": "KNOWLEDGE_REQUIRED",
      "blocking": true,
      "message": "Approve at least one business knowledge source."
    }
  ],
  "blocking": [
    {
      "code": "KNOWLEDGE_REQUIRED",
      "blocking": true,
      "message": "Approve at least one business knowledge source."
    }
  ],
  "warnings": [],
  "checks": {
    "packageEnabled": true,
    "configuration": true,
    "activeChannels": 1,
    "approvedKnowledge": 0
  }
}
```

Errors: `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

## 8. Knowledge test over HTTP

### Knowledge test (single question)

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/test` — permission: owner, admin, member (not viewer)

A dry run: asks the agent a question using only approved knowledge. It never sends anything to a customer, never creates leads or conversations, and changes no data. It does use the language model.

| Field | Type | Required | Rules |
|---|---|---|---|
| `question` | string | yes | 1–2,000 characters |

No other fields — `history` is **not** accepted here (captured `400`); use the socket for follow-up questions.

Success (contract):

```json
{
  "answer": "Delivery to Samarkand costs 30,000 UZS.",
  "references": [
    {
      "sourceId": "6abfc59fde10265c86bd373f",
      "sourceName": "Delivery and shipping",
      "sourceType": "manual_qa",
      "page": null
    }
  ]
}
```

`references[].sourceType`: `business_profile`, `manual_text`, `manual_qa`, `file`, `website`, `instagram` or `conversation`. When nothing approved covers the question, `answer` says so and `references` is empty.

Captured with the language model unreachable:

`POST /api/v1/workspaces/{workspaceId}/sales-operator/company-knowledge/test`

```json
{
  "question": "How much is delivery to Samarkand?"
}
```

Response `503`

```json
{
  "error": {
    "code": "COMPANY_KNOWLEDGE_TEST_UNAVAILABLE",
    "message": "The Sales Agent knowledge test is temporarily unavailable.",
    "details": {
      "retryable": true,
      "remediation": "Try the Company Knowledge test again shortly.",
      "correlationId": "3dc7769d-7985-4312-b04c-65cfc284db6c"
    },
    "requestId": "3dc7769d-7985-4312-b04c-65cfc284db6c",
    "retryable": true
  }
}
```

Errors: `400 BAD_REQUEST`, `403 AGENT_LICENSE_REQUIRED` (workspace not entitled to Sales Operator), `503 COMPANY_KNOWLEDGE_TEST_UNAVAILABLE` (language model unavailable — retryable), `401` (token), `403 FORBIDDEN` (role), `404 SALES_OPERATOR_NOT_INSTALLED`, `429` (rate limit, plain text).

## 9. Knowledge test over the socket

Same dry run, but streamed and with conversation history for follow-up questions. Connection details: [13. Realtime connection](#13-realtime-connection). Permission: owner, admin, member.

**Start** — emit `company-knowledge-test:invoke` with an acknowledgement callback:

```json
{
  "requestId": "kt-1",
  "workspaceId": "c8d9694dc6bc6e6a9522a083",
  "question": "Do you deliver to Samarkand?",
  "history": [
    {
      "role": "user",
      "content": "What are your opening hours?"
    },
    {
      "role": "assistant",
      "content": "We are open Monday to Saturday, 9:00 to 20:00."
    }
  ]
}
```
| Field | Type | Required | Rules |
|---|---|---|---|
| `requestId` | string | no | 1–120 characters, letters, digits, `.`, `_`, `:`, `-`, starting with a letter or digit; generated if omitted. Use one per question. |
| `workspaceId` | string | yes | |
| `question` | string | yes | 1–2,000 characters |
| `history` | array | no | up to 12 messages, 12,000 characters in total; `role` is `user` or `assistant`, `content` 1–2,000 characters |

**Acknowledgement** (contract):

```json
{
  "ok": true,
  "requestId": "kt-1"
}
```
or
```json
{
  "ok": false,
  "requestId": "kt-1",
  "error": {
    "code": "TOO_MANY_ACTIVE_REQUESTS",
    "message": "Too many Company Knowledge tests are active on this connection."
  }
}
```
**Events** — listen to `company-knowledge-test:event`. Every event has `requestId` and `type`, in this order:

```json
{
  "requestId": "kt-1",
  "type": "started",
  "executionMode": "company_knowledge_test"
}
```
```json
{
  "requestId": "kt-1",
  "type": "status",
  "progress": {
    "phase": "retrieving_knowledge"
  }
}
```
```json
{
  "requestId": "kt-1",
  "type": "status",
  "progress": {
    "phase": "generating_answer",
    "retrievedSourceCount": 1,
    "retrievedFactCount": 2
  }
}
```
```json
{
  "requestId": "kt-1",
  "type": "delta",
  "text": "Delivery to Samarkand "
}
```
```json
{
  "requestId": "kt-1",
  "type": "completed",
  "result": {
    "answer": "Delivery to Samarkand costs 30,000 UZS.",
    "references": [
      {
        "sourceId": "6abfc59fde10265c86bd373f",
        "sourceName": "Delivery and shipping",
        "sourceType": "manual_qa",
        "page": null
      }
    ]
  }
}
```
Instead of `completed` you may get:

```json
{
  "requestId": "kt-1",
  "type": "canceled"
}
```
```json
{
  "requestId": "kt-1",
  "type": "error",
  "error": {
    "code": "COMPANY_KNOWLEDGE_TEST_UNAVAILABLE",
    "message": "The Sales Agent knowledge test is temporarily unavailable.",
    "retryable": true
  }
}
```
Concatenate `delta.text` in order to show the answer as it arrives; `completed.result` has the final answer and references (use it as the source of truth). All of the above is **(contract)**: the success path needs the language model.

**Cancel** — emit `company-knowledge-test:cancel` with `{ "requestId": "kt-1" }` and a callback; the ack is `{ "ok": true, "requestId": "kt-1" }` if that test was running, `{ "ok": false }` otherwise. The test then emits `canceled`.

**Socket error codes** (in the ack and in an `error` event):

| Code | Retryable | When |
|---|---|---|
| `INVALID_REQUEST` | no | payload fails the rules above |
| `DUPLICATE_REQUEST` | no | a test with this `requestId` is already running |
| `TOO_MANY_ACTIVE_REQUESTS` | yes | more than 2 tests running on this connection |
| `RATE_LIMITED` | yes | more than 30 tests started in the last minute on this connection |
| `FORBIDDEN` / `WORKSPACE_PERMISSION_REQUIRED` | no | not a member, or a viewer |
| `AGENT_LICENSE_REQUIRED` | no | workspace not entitled to Sales Operator |
| `SALES_OPERATOR_NOT_INSTALLED` | no | |
| `COMPANY_KNOWLEDGE_TEST_UNAVAILABLE` | yes | language model unavailable or any unexpected failure |

**Limits:** 2 tests at once and 30 starts per minute, per socket connection. **Disconnecting cancels** every running test on that connection; there is no resume — ask the question again after reconnecting.

## 10. Type and value mappings

**Source type, request → response**

| You send `sourceType` | Response `sourceType` | Response `sourceFormat` |
|---|---|---|
| `text_note`, `text`, `product`, `service`, `pricing`, `business_policy` | `text` | `plain_text` |
| `faq`, `qa` | `qa` | `qa` |
| (upload) | `file` | `pdf`, `docx` or `txt` |
| `file`, `pdf`, `docx`, `xlsx`, `csv` on `POST /knowledge` | — | `400 KNOWLEDGE_FILE_INVALID` "Use the knowledge upload endpoint for files." |

Website and Instagram imports and company text are stored as `text` / `plain_text`; tell them apart by `provenance.origin` (`website`, `instagram`, `pasted_text`) or the title.

**Fact categories** (all 20)

| Value | Label |
|---|---|
| `company_name` | Company name |
| `industry` | Industry |
| `description` | Description |
| `product` | Product |
| `service` | Service |
| `target_customer` | Target customer |
| `value_proposition` | Why customers choose us |
| `market` | Market or service area |
| `language` | Language |
| `website` | Website |
| `social_profile` | Social profile |
| `contact` | Contact |
| `integration` | Integration |
| `key_fact` | Key fact |
| `faq_topic` | FAQ topic |
| `non_offer` | Something we don't offer |
| `brand_voice` | Brand voice |
| `sales_instruction` | Sales instruction |
| `pricing` | Pricing |
| `promotion` | Promotion |

**Fact statuses:** `proposed` (needs review), `approved` (used by the agent), `rejected`, `disabled`.

**Fact `sourceType`:** `business_profile`, `manual_text`, `manual_qa`, `file`, `website`, `instagram`, `conversation`.

**Conflicts:** `conflictType` — `value_mismatch` (different value for the same key), `authority_protected` (would override a fact with higher authority, e.g. one edited by a person), `time_sensitive` (involves a time-limited fact). `status` — `open`, `resolved`, `dismissed`. `resolution` — `accepted_incoming` (the newer fact was approved), `kept_existing` (it was rejected), `dismissed` (it was disabled), or `null` while open.

**Coverage areas** (`missing` in health and summary)

| Key | Label | Filled by approved facts in |
|---|---|---|
| `companyIdentity` | Company name or industry | `company_name`, `industry` |
| `description` | Company description | `description` |
| `productsAndServices` | Products and services | `product`, `service` |
| `targetCustomers` | Target customers | `target_customer` |
| `valuePropositions` | Why customers choose you | `value_proposition` |
| `contactInformation` | Contact details | `contact` |
| `faqDetailKnowledge` | FAQ topics or key facts | `faq_topic`, `key_fact` |

**Readiness codes** (`issues` / `blocking`; all are blocking; `warnings` is always empty today)

| Code | Meaning | What the user should do |
|---|---|---|
| `PACKAGE_DISABLED` | Sales Operator is not enabled or authorised for the workspace | Enable Sales Operator (owner/admin) |
| `CONFIGURATION_REQUIRED` | The Sales configuration has never been saved | Complete the Sales setup |
| `CHANNEL_REQUIRED` | No active customer channel | Connect a channel |
| `KNOWLEDGE_REQUIRED` | No live source (approved, enabled, processed) | Approve at least one knowledge source |

## 11. Editing an approved source

**Yes — the agent stops using an approved source as soon as its content is edited, until someone approves it again.**

Editing the text or Q&A of a source creates a new version, re-indexes it and sets it back to review (`approvalStatus: "pending_review"`, `state: "needs_review"`, approval date cleared). The agent only uses approved sources, so the edited content is not used, and neither is the previous version. Confirmed locally:

| Step | Search for "opening hours Saturday" | `readiness.checks.approvedKnowledge` |
|---|---|---|
| After approving the source | 1 result | 3 |
| After editing it | no results | 2 |
| After approving it again | (used again) | — |

Saving without changing the text or the Q&A entries keeps the approval, and so does a title-only change (the new title is saved; see 5.9). Any change to the text or entries counts as a content change. In the UI: warn before saving an edit to a live source ("This source will stop being used until it is approved again"), and offer "Save and approve" for owners and admins (two calls: `PUT`, then `POST …/approve`).

## 12. File upload rules

| Rule | Value |
|---|---|
| Accepted | `.pdf` (`application/pdf`), `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`), `.txt` (`text/plain`, UTF-8) |
| Also accepted as MIME type | `application/octet-stream` for all three; `application/zip` for `.docx` |
| Checked | the extension, the MIME type **and** the file contents must agree (a PDF must start with `%PDF-`, a DOCX must be a ZIP, a TXT must contain no NUL bytes) |
| Size | 1 byte to 10 MB (10,485,760 bytes) |
| Text | at most 1,500,000 characters after extraction |
| One file per request | field name `file` |

Captured errors:

| Upload | Response |
|---|---|
| Empty file | `400 KNOWLEDGE_FILE_INVALID` — "Knowledge files must be between 1 byte and 10 MB." |
| PNG image | `415 KNOWLEDGE_FILE_UNSUPPORTED` — "Only PDF, DOCX, UTF-8 TXT, CSV and XLSX knowledge files are supported." |
| Text file renamed to .pdf | `415 KNOWLEDGE_FILE_UNSUPPORTED` — "Only PDF, DOCX, UTF-8 TXT, CSV and XLSX knowledge files are supported." |
| TXT that is not UTF-8 | `400 KNOWLEDGE_FILE_INVALID` — "TXT knowledge files must use valid UTF-8 text." |
| Scanned PDF (image only, no text layer) | `400 KNOWLEDGE_FILE_INVALID` — "The PDF contains no selectable text." |
| File over 10 MB | `400 KNOWLEDGE_FILE_INVALID` — "The knowledge file is malformed or cannot be read safely." |
| No file field | `400 KNOWLEDGE_FILE_INVALID` — "A PDF, DOCX, or TXT file is required." |

Other file errors (from the server rules, not captured): a PDF that cannot be parsed → `400 KNOWLEDGE_FILE_INVALID` "The PDF could not be parsed safely."; a DOCX that is malformed, encrypted or missing its body → `400 KNOWLEDGE_FILE_INVALID` with a matching message; a file with no readable text → "The knowledge file contains no readable text."; extracted text too large → "The extracted knowledge content is too large."

**Scanned PDFs are rejected**: there is no text recognition (OCR). Ask the user to upload a PDF with selectable text, or paste the text instead.

Check type and size in the browser before uploading (accept `.pdf,.docx,.txt`, max 10 MB) and still handle the server errors above.

## 13. Realtime connection

The streaming knowledge test and live updates for conversations and other Sales data use one Socket.IO connection to the API server.

| Environment | URL | Path |
|---|---|---|
| Production | `https://api.ydeck.app` | `/realtime` |
| Local | `http://localhost:2026` (or the API's `PORT`) | `/realtime` |

```js
import { io } from 'socket.io-client';
const socket = io('https://api.ydeck.app', { path: '/realtime', auth: { token: accessToken } });
```

- **Connect to the API origin directly.** The web app's `/api/v1` proxy does not cover `/realtime`.
- **Auth:** the access token in `auth.token` (or an `Authorization: Bearer` header). It is checked when connecting; an invalid or expired token fails the connection with the error message "Invalid or expired access token" or "Missing access token". On that error, refresh the token, set `socket.auth = { token: newToken }` and call `socket.connect()`.
- **CORS:** the server only accepts browser origins listed in its `AUTH_ALLOWED_WEB_ORIGINS` setting (comma-separated). Production must list the web app's origin (for example `https://ydeck.app` and `https://www.ydeck.app`). Locally, when the setting is not set, only `http://localhost:3005` and `http://127.0.0.1:3005` are accepted; if the web dev server runs elsewhere, set `AUTH_ALLOWED_WEB_ORIGINS` in the API's `.env`.
- **Reconnect:** use Socket.IO's built-in reconnection (on by default). Anything running on the old connection is gone: knowledge tests are cancelled on disconnect and must be asked again. The server uses Socket.IO's default heartbeat (ping every 25 s, 20 s timeout).
- **Limits:** knowledge test — 2 running and 30 per minute per connection (see 9). Messages over 1 MB are refused by Socket.IO.
- **Live updates** (conversations, messages, drafts, hand-offs, leads, channels) use this same connection and token: `workspace:subscribe`, `workspace:event`, `workspace:control`. See `web-impact.md`, "Phase 2c", and the "realtime" section of `frontend-types.ts`.

## 14. Local development

Run the API locally with the development seed:

```bash
# in the API repository, .env:
NODE_ENV=development
DATABASE_URL=mongodb://127.0.0.1:27017/ydeck
SEED_USER_EMAIL=web-team@example.test
SEED_USER_PASSWORD=choose-a-local-password
META_GRAPH_BASE_URL=http://127.0.0.1:9
META_INSTAGRAM_GRAPH_BASE_URL=http://127.0.0.1:9
META_INSTAGRAM_TOKEN_BASE_URL=http://127.0.0.1:9

npm run seed:dev     # creates the Seed Shop workspace and three users
npm run dev          # API on http://localhost:2026
```

Sign in as the owner (`SEED_USER_EMAIL` / `SEED_USER_PASSWORD`), member (`seed.member+<local part>@<domain>`, password + `-member`) or viewer (`seed.viewer+…`, password + `-viewer`). Remove the seed with `npm run seed:dev -- --reset`.

The seed adds its knowledge the same way the console does: four sources (two Q&A, two text), indexed and searchable, two approved and two waiting for review, plus approved facts from the seed's business profile.

What works locally, and what the web will see when an outside service is not configured:

| Feature | Needs | Without it (what the web sees) |
|---|---|---|
| Add, edit, approve, enable, disable, delete, search sources | nothing external | works; search uses a built-in local method (`embedding.model: "ydeck-local-hash-v1"`) |
| Embeddings provider | OpenAI key on the API | falls back to the local method automatically; no error |
| Fact extraction from sources | language model key | sources still `201`/`200`; `companyExtraction.status: "failed"`, `errorCode: "COMPANY_KNOWLEDGE_EXTRACTION_FAILED"`; no proposed facts; `summary.extractionFailures` counts them |
| Business-profile facts | nothing external | created when the Sales configuration is saved with a business profile |
| Knowledge test | language model key | `503 COMPANY_KNOWLEDGE_TEST_UNAVAILABLE` (HTTP) or an `error` event (socket) |
| Re-sync (rebuild) | language model key | `503 COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE` (retryable) |
| Website import | outbound internet | `422 COMPANY_WEBSITE_IMPORT_FAILED` |
| Instagram import | Meta | `503 INSTAGRAM_KNOWLEDGE_UNAVAILABLE` (retryable); with the seed's fake channel it can never succeed |

## 15. Known issues and planned changes

Items marked **Fixed** need no workaround. For the others: current behaviour, then the planned change.

1. **Fixed (2026-10-02): the Company Core stopped updating after it was first built.** Fact edit, approve, reject and disable return `200`; saving the business profile returns `200`; approving, unapproving, enabling, disabling and deleting a source refresh the core. Core, health and summary change straight away (captured in 6.3 and 7.1–7.3).
2. **Fixed (2026-10-02): re-sync returned `500 INTERNAL`.** It now returns a retryable `503 COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE` when the language model is unavailable, and `200` with per-source `errorCode`s when only some sources fail (5.14).
3. **Fixed (2026-10-02): Instagram import returned `500 INTERNAL` when Meta could not be reached.** It now returns a retryable `503 INSTAGRAM_KNOWLEDGE_UNAVAILABLE`; an expired token returns `409 INSTAGRAM_TOKEN_EXPIRED` and a missing permission `403 INSTAGRAM_PERMISSION_MISSING` (5.7).
4. **Fact extraction failures are quiet.** Sources are created (`201`) but `companyExtraction.status` is `failed`. Current behaviour, by design; show it as a secondary note with a re-process action.
5. **Fixed (2026-10-02): seeded knowledge did not look like real knowledge.** The development seed now adds its sources through the normal path: they have passages, are searchable, have a content hash and only use `pending_review` / `approved`.
6. **Retry flags disagree.** Some errors have `details.retryable: true` but top-level `retryable: false` (e.g. `COMPANY_WEBSITE_IMPORT_FAILED`). Current behaviour; treat either as retryable.
7. **`429` is plain text**, not the JSON error format. Current behaviour; check the status before parsing JSON.
8. **The HTTP knowledge test does not take `history`** (`400` if sent). Current behaviour; use the socket for follow-ups. A possible later change may accept `history` over HTTP.
9. **Duplicate content returns the existing source with `201`**, not an error. Current behaviour; compare ids.
10. **Approving a disabled source** sets `approvalStatus: "approved"` but it stays `disabled` until enabled. Current behaviour; show "Approved · Disabled".
11. **`approvalStatus: "rejected"` is never produced** by the current API (there is no reject for sources; use unapprove or disable). Keep the display mapping for older data.
12. **Agent wording.** The agent's knowledge comes only from approved sources and facts, but its reply text is written by a language model that also sees unapproved context (for example Instagram captions), limited only by its instructions. Nothing for the web to change; mentioned so the team is not surprised by a reply that paraphrases a post. Changed (Phase 2c, 2026-10-03): automated replies no longer see Instagram captions, and the agent replies only when an approved source passage, or approved Company Core facts confirmed by the reply model, answer the question; otherwise the conversation goes to the team (`knowledge_missing`).
13. **Fixed (2026-10-02): title-only edits were ignored.** A `PUT` that changes only the `title` saves it and keeps the approval and `sourceVersion` (5.9). "Rename" can be offered on its own.

## 16. Error codes

Every code the routes in this guide can return:

| Code | Status | Retryable | Meaning |
|---|---|---|---|
| `BAD_REQUEST` | 400 | no | validation failed; `details` lists the fields |
| `AUTH_REQUIRED` (and other `AUTH_*` codes) | 401 | no | missing, invalid or expired token — refresh and retry |
| `FORBIDDEN` | 403 | no | the user's role cannot do this |
| `AGENT_LICENSE_REQUIRED` | 403 | no | workspace not entitled to Sales Operator (knowledge test) |
| `SALES_OPERATOR_NOT_INSTALLED` | 404 | no | Sales Operator not installed in the workspace |
| `KNOWLEDGE_SOURCE_NOT_FOUND` | 404 | no | |
| `KNOWLEDGE_CONTENT_INVALID` | 400 | no | empty, too long, too many Q&A entries, or edit duplicates another source |
| `KNOWLEDGE_FILE_INVALID` | 400 | no | file empty, too big, unreadable, scanned PDF, not UTF-8, no file, or file type sent to `POST /knowledge` |
| `KNOWLEDGE_FILE_UNSUPPORTED` | 415 | no | not a PDF, DOCX or TXT (or contents don't match the extension) |
| `KNOWLEDGE_PROCESSING_FAILED` | 422 | no | the content could not be indexed |
| `KNOWLEDGE_NOT_APPROVED` | 409 | no | approve/unapprove while processing or failed |
| `KNOWLEDGE_SOURCE_STATE_INVALID` | 409 | no | edit a file source; enable/disable while processing or failed |
| `COMPANY_KNOWLEDGE_FACT_NOT_FOUND` | 404 | no | |
| `COMPANY_KNOWLEDGE_FACT_INVALID` | 400 | no | |
| `COMPANY_KNOWLEDGE_EXTRACTION_FAILED`, `COMPANY_KNOWLEDGE_MODEL_OUTPUT_INVALID` | — | — | appear as `companyExtraction.errorCode` and as `errorCode` of a re-sync source, not as a response error |
| `COMPANY_KNOWLEDGE_EXTRACTION_UNAVAILABLE` | 503 | yes | re-sync: the language model is unavailable |
| `COMPANY_KNOWLEDGE_TEST_UNAVAILABLE` | 503 | yes | knowledge test unavailable |
| `COMPANY_WEBSITE_IMPORT_INVALID` | 400 | no | the URL is not a supported public address |
| `COMPANY_WEBSITE_IMPORT_FAILED` | 422 | yes (`details.retryable`) | the site could not be read |
| `INSTAGRAM_NOT_CONNECTED` | 409 | no | no active Instagram channel with that id |
| `INSTAGRAM_KNOWLEDGE_UNAVAILABLE` | 409 | no | no captions or no media access |
| `INSTAGRAM_KNOWLEDGE_UNAVAILABLE` | 503 | yes | Instagram could not be reached during an import |
| `INSTAGRAM_TOKEN_EXPIRED`, `INSTAGRAM_TOKEN_INVALID` | 409 | no | reconnect Instagram |
| `INSTAGRAM_PERMISSION_MISSING` | 403 | no | reconnect and approve all permissions |
| `INTERNAL` | 500 | yes | unexpected server error; no route in this guide is known to return it — quote `requestId` when reporting |
| (plain text) | 429 | yes | rate limit |

## 17. TypeScript types

`frontend-types.ts`, section "knowledge", has a type for every request, response, event and value list in this guide: `KnowledgeSource`, `KnowledgeSourceState`, `KnowledgeExtractionStatus`, `KnowledgeApprovalStatus`, `KnowledgeActiveState`, `KnowledgeCompanyExtraction`, `KnowledgeSourceCreateRequest`, `KnowledgeQaEntry`, `KnowledgeUploadForm`, `KnowledgeSourceUpdateRequest`, `KnowledgeSearchRequest`, `KnowledgeSearchResult`, `KnowledgeSearchResponse`, `KnowledgeDisplayStatus` (the function is in §4), `CompanyKnowledgeFact` (and its category, status and source-type unions), `CompanyKnowledgeFactEditRequest`, `CompanyKnowledgeFactActionRequest`, `CompanyKnowledgeConflict` (with its type, status and resolution unions), `CompanyCore`, `CompanyKnowledgeHealth`, `CompanyKnowledgeCoverageKey`, `CompanyKnowledgeSummary`, `CompanyKnowledgeManualRequest`, `CompanyWebsiteImportRequest/Response`, `CompanyInstagramImportRequest/Response`, `CompanyKnowledgeRebuildRequest/Response`, `CompanyKnowledgeExtractionErrorCode`, `SalesRuntimeReadiness`, `SalesReadinessIssue`, `SalesReadinessCode`, `CompanyKnowledgeTestRequest/Response`, `CompanyKnowledgeTestInvocation`, `CompanyKnowledgeTestAck`, `CompanyKnowledgeTestCancelRequest`, `CompanyKnowledgeTestCancelAck`, `CompanyKnowledgeTestProgress`, `CompanyKnowledgeTestSocketEvent`, `CompanyKnowledgeTestSocketErrorCode`, `KnowledgeErrorCode`, and `ApiErrorEnvelope`.
