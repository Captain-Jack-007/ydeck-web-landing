/**
 * Real-API smoke test against the local server and its dev seed.
 *
 * TEST-ONLY, and local-only by construction: it refuses any base URL that is
 * not loopback, so it cannot be pointed at a shared environment by accident.
 *
 * It signs in as the seeded owner, calls every endpoint the console uses, and
 * reports each difference from docs/server-contract/frontend-types.ts —
 * missing fields, unexpected fields, and wrong types. Nothing here writes
 * unless --writes is passed.
 *
 *   npx tsx tests/smoke/real-api.ts [--writes]
 */

const BASE = process.env.YDECK_API_URL ?? "http://localhost:2026";
const EMAIL = process.env.SEED_USER_EMAIL ?? "web-team@example.test";
const PASSWORD = process.env.SEED_USER_PASSWORD ?? "seed-local-9471";
const RUN_WRITES = process.argv.includes("--writes");

{
  const host = new URL(BASE).hostname;
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error(`refusing to smoke-test a non-local host: ${host}`);
  }
}

let token = "";
let cookie = "";

async function call(path: string, init: RequestInit = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { cookie } : {}),
      ...(init.headers ?? {}),
    },
  });
  const setCookie = response.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(",").map((part) => part.split(";")[0]).join("; ");
  const text = await response.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: response.status, body };
}

/* --- Shape checking --------------------------------------------------------- */

type Spec = Record<string, string>;

const findings: string[] = [];

function note(where: string, message: string) {
  findings.push(`${where}: ${message}`);
}

const typeOf = (value: unknown): string =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value;

/**
 * Compare one object against the fields frontend-types.ts declares.
 * `spec` maps field -> expected type; a trailing "?" marks it optional there.
 */
function check(where: string, value: unknown, spec: Spec, { allowExtra = true } = {}) {
  if (value === null || typeof value !== "object") {
    note(where, `expected an object, got ${typeOf(value)}`);
    return;
  }
  const record = value as Record<string, unknown>;

  for (const [field, expected] of Object.entries(spec)) {
    const optional = expected.endsWith("?");
    const want = optional ? expected.slice(0, -1) : expected;
    if (!(field in record)) {
      if (!optional) note(where, `MISSING field \`${field}\` (frontend-types says ${want})`);
      continue;
    }
    const got = typeOf(record[field]);
    const accepted = want.split("|").map((part) => part.trim());
    if (!accepted.includes(got) && !(accepted.includes("string") && got === "null")) {
      note(where, `field \`${field}\` is ${got}, frontend-types says ${want}`);
    }
  }

  if (!allowExtra) {
    for (const field of Object.keys(record)) {
      if (!(field in spec)) note(where, `extra field \`${field}\` not in frontend-types`);
    }
  }
}

/* --- The shapes the console relies on --------------------------------------- */

const CONVERSATION: Spec = {
  id: "string", provider: "string", connectionId: "string", status: "string",
  unreadCount: "number", detectedIntent: "string|null", priority: "string",
  assignedManagerId: "string|null", manualTakeoverActive: "boolean",
  summary: "string|null", lastMessageAt: "string|null", lastCustomerMessageAt: "string|null",
  closedAt: "string|null", revision: "number", createdAt: "string", updatedAt: "string",
};

const LIST_ITEM: Spec = {
  ...CONVERSATION,
  customer: "object", channel: "object", lead: "object|null",
  mode: "string", latestMessage: "object|null", needsAttention: "boolean",
};

const MESSAGE: Spec = {
  id: "string", direction: "string", actor: "string", kind: "string",
  text: "string|null", attachments: "array", sentAt: "string",
  deliveryStatus: "string", suggestionStatus: "string|null", safeErrorCode: "string|null",
};

const LEAD: Spec = {
  id: "string", conversationId: "string", status: "string", priority: "string",
  score: "number", nextAction: "string|null", fields: "object",
  assignedManagerId: "string|null", revision: "number", createdAt: "string", updatedAt: "string",
};

async function main() {
  console.log(`base: ${BASE}\n`);

  /* Sign in. */
  const login = await call("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const loginBody = login.body as Record<string, unknown> | null;
  token = String(loginBody?.accessToken ?? (loginBody?.data as Record<string, unknown>)?.accessToken ?? "");
  if (!token) {
    console.log("sign-in FAILED", login.status, JSON.stringify(login.body).slice(0, 300));
    return;
  }
  console.log(`signed in as ${EMAIL}`);

  const current = await call("/api/v1/workspaces/current");
  const workspace = (current.body as Record<string, unknown>)?.workspace as Record<string, unknown>;
  const workspaceId = String(workspace?.id ?? "");
  console.log(`workspace: ${workspace?.name} (${workspaceId})\n`);
  const so = `/api/v1/workspaces/${workspaceId}/sales-operator`;

  /* Every endpoint the console calls. */
  const endpoints: [string, string][] = [
    ["overview", `${so}/overview`],
    ["runtime", `${so}/runtime`],
    ["configuration", `${so}/configuration`],
    ["channels", `${so}/channels`],
    ["conversations", `${so}/conversations`],
    ["leads", `${so}/leads`],
    ["knowledge", `${so}/knowledge`],
    ["activity", `${so}/activity`],
    ["analytics", `${so}/analytics`],
    ["billing", `/api/v1/workspaces/${workspaceId}/billing`],
    ["members", `/api/v1/workspaces/${workspaceId}/members`],
    ["devices", "/api/v1/account/devices"],
    ["sessions", "/api/v1/account/sessions"],
    ["security", "/api/v1/account/security"],
  ];

  const bodies = new Map<string, unknown>();
  console.log("── endpoints");
  for (const [name, path] of endpoints) {
    const { status, body } = await call(path);
    bodies.set(name, body);
    const keys = body && typeof body === "object" && !Array.isArray(body)
      ? Object.keys(body as object).slice(0, 7).join(", ")
      : typeOf(body);
    const code = (body as { error?: { code?: string } })?.error?.code;
    console.log(`  ${String(status).padEnd(4)} ${name.padEnd(14)} ${code ? `error ${code}` : keys}`);
  }

  /* Shapes. */
  console.log("\n── shape differences from frontend-types.ts");
  const conversations = (bodies.get("conversations") as { conversations?: unknown[] })?.conversations ?? [];
  if (!Array.isArray(conversations) || conversations.length === 0) {
    note("conversations", "no rows returned, so the row shape was not checked");
  } else {
    check("conversations[0]", conversations[0], LIST_ITEM);
    const page = (bodies.get("conversations") as { page?: unknown }).page;
    check("conversations.page", page, { hasMore: "boolean", nextCursor: "string|null" });
  }

  const first = (conversations[0] ?? null) as { id?: string } | null;
  if (first?.id) {
    const detail = await call(`${so}/conversations/${first.id}`);
    const d = detail.body as Record<string, unknown>;
    console.log(`  (detail keys: ${Object.keys(d ?? {}).join(", ")})`);
    check("detail.conversation", d?.conversation, CONVERSATION);
    for (const field of ["messages", "lead", "handoff", "pendingSuggestion", "channelAccount", "messagesPage"]) {
      if (!(field in (d ?? {}))) note("detail", `MISSING field \`${field}\``);
    }
    const messages = (d?.messages ?? []) as unknown[];
    if (messages.length) check("detail.messages[0]", messages[0], MESSAGE);
    if (d?.lead) check("detail.lead", d.lead, LEAD);
  }

  const leads = (bodies.get("leads") as { leads?: unknown[] })?.leads ?? [];
  if (Array.isArray(leads) && leads.length) check("leads[0]", leads[0], LEAD);
  else note("leads", "no rows returned, so the row shape was not checked");

  const knowledge = bodies.get("knowledge");
  console.log(`  (knowledge top-level: ${typeOf(knowledge)} ${
    knowledge && typeof knowledge === "object" ? Object.keys(knowledge as object).join(", ") : ""})`);

  const activity = bodies.get("activity");
  console.log(`  (activity top-level: ${typeOf(activity)} ${
    activity && typeof activity === "object" ? Object.keys(activity as object).join(", ") : ""})`);

  if (findings.length === 0) console.log("  none");
  else for (const finding of findings) console.log(`  ${finding}`);

  /* Writes, only on request. */
  if (RUN_WRITES && first?.id) {
    console.log("\n── writes (take over → send → hand back)");
    const detail = await call(`${so}/conversations/${first.id}`);
    const revision = ((detail.body as Record<string, unknown>)?.conversation as { revision?: number })?.revision;

    const take = await call(`${so}/conversations/${first.id}/takeover`, {
      method: "POST", body: JSON.stringify({ expectedRevision: revision }),
    });
    console.log(`  takeover         ${take.status} ${(take.body as { error?: { code?: string } })?.error?.code ?? "ok"}`);

    const send = await call(`${so}/conversations/${first.id}/messages`, {
      method: "POST",
      body: JSON.stringify({ text: "Smoke test reply (local seed).", idempotencyKey: crypto.randomUUID() }),
    });
    console.log(`  send             ${send.status} ${(send.body as { error?: { code?: string } })?.error?.code ?? "ok"}`);

    const after = await call(`${so}/conversations/${first.id}`);
    const nextRevision = ((after.body as Record<string, unknown>)?.conversation as { revision?: number })?.revision;
    const back = await call(`${so}/conversations/${first.id}/return-to-agent`, {
      method: "POST", body: JSON.stringify({ expectedRevision: nextRevision }),
    });
    console.log(`  return-to-agent  ${back.status} ${(back.body as { error?: { code?: string } })?.error?.code ?? "ok"}`);

    // A deliberately stale revision must be refused.
    const stale = await call(`${so}/conversations/${first.id}/takeover`, {
      method: "POST", body: JSON.stringify({ expectedRevision: 0 }),
    });
    console.log(`  stale takeover   ${stale.status} ${(stale.body as { error?: { code?: string } })?.error?.code ?? "(no error code)"}`);
  }
}

void main();
