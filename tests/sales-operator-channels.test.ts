import assert from "node:assert/strict";
import { en } from "@/src/i18n/dictionaries/en";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import { clearApiAccessToken, YDeckApiError } from "@/src/api/client";
import * as salesOperatorApi from "@/src/api/sales-operator";
import {
  buildInstagramReturnUrl,
  parseInstagramCallback,
  safeProviderImageUrl,
  liveChannelConnections,
  safeSalesOperatorError,
  sanitizeInstagramAssets,
  validateCloudAuthorizationUrl,
} from "@/src/lib/sales-operator-channels";
import { ru } from "@/src/i18n/dictionaries/ru";
import {
  INSTAGRAM_COMPLETION_TTL_MS,
  INSTAGRAM_DESKTOP_CHANNELS_URL,
  captureInstagramCompletionContext,
  instagramCallbackFailure,
  instagramErrorExperience,
  markInstagramConfirmationStarted,
  parseInstagramCompletionContext,
  noteInstagramJustConnected,
  pendingInstagramCompletion,
  takeInstagramJustConnected,
  readInstagramCompletionContext,
  resolveConnectedInstagramChannel,
  saveInstagramCompletionContext,
} from "@/src/lib/instagram-oauth-completion";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearApiAccessToken();
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("channels load from the active workspace endpoint", async () => {
  let requestedUrl = "";
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrl = String(input);
    return jsonResponse({ connections: [] });
  }) as typeof fetch;

  await salesOperatorApi.listChannelConnections("workspace-a");
  assert.equal(requestedUrl, "/api/v1/workspaces/workspace-a/sales-operator/channels");
});

test("Instagram begin sends the exact provider and approved HTTPS return route once", async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return jsonResponse({
      authorizationSessionId: "authorization-session",
      authorizationUrl: "https://www.facebook.com/dialog/oauth?cloud=owned",
      expiresAt: "2026-08-15T12:00:00.000Z",
    }, 201);
  }) as typeof fetch;

  const redirectTarget = buildInstagramReturnUrl("https://ydeck.app", "workspace-a");
  const result = await salesOperatorApi.beginInstagramAuthorization("workspace-a", redirectTarget);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, "/api/v1/workspaces/workspace-a/sales-operator/channels/meta/begin");
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
    provider: "instagram",
    redirectTarget: "https://ydeck.app/sales-operator/channels/instagram/return?flowWorkspaceId=workspace-a",
  });
  assert.equal(validateCloudAuthorizationUrl(result.authorizationUrl), result.authorizationUrl);
});

test("Instagram return routes require HTTPS (local console excepted) and Cloud authorization URLs are never constructed locally", () => {
  assert.equal(
    buildInstagramReturnUrl("http://localhost:3005", "workspace-a"),
    "http://localhost:3005/sales-operator/channels/instagram/return?flowWorkspaceId=workspace-a",
  );
  assert.throws(() => buildInstagramReturnUrl("http://ydeck.app", "workspace-a"), /HTTPS/);
  assert.throws(() => validateCloudAuthorizationUrl("javascript:alert(1)"), /invalid authorization URL/i);
  assert.equal(validateCloudAuthorizationUrl("https://www.facebook.com/dialog/oauth?state=cloud"), "https://www.facebook.com/dialog/oauth?state=cloud");
});

test("callback parsing accepts only asset_selection_required with bounded temporary state", () => {
  assert.deepEqual(parseInstagramCallback({
    metaStatus: "asset_selection_required",
    authorizationSessionId: "session-id",
    flowWorkspaceId: "workspace-a",
  }), {
    ok: true,
    authorizationSessionId: "session-id",
    flowWorkspaceId: "workspace-a",
  });
  assert.deepEqual(parseInstagramCallback({
    metaStatus: "connected",
    authorizationSessionId: "session-id",
    flowWorkspaceId: "workspace-a",
  }), { ok: false, reason: "invalid_status" });
  assert.deepEqual(parseInstagramCallback({
    metaStatus: "asset_selection_required",
    authorizationSessionId: "x".repeat(1025),
    flowWorkspaceId: "workspace-a",
  }), { ok: false, reason: "invalid_session" });
});

test("Instagram completion parsing requires a safe opaque session and allows the optional workspace hint", () => {
  const now = Date.parse("2026-08-17T10:00:00.000Z");
  assert.deepEqual(parseInstagramCompletionContext({
    metaStatus: "asset_selection_required",
    authorizationSessionId: "opaque.session_token-123",
    flowWorkspaceId: null,
  }, now), {
    ok: true,
    context: {
      authorizationSessionId: "opaque.session_token-123",
      flowWorkspaceId: null,
      expiresAt: now + INSTAGRAM_COMPLETION_TTL_MS,
    },
  });
  assert.deepEqual(parseInstagramCompletionContext({
    metaStatus: "asset_selection_required",
    authorizationSessionId: null,
    flowWorkspaceId: "workspace-a",
  }, now), { ok: false, reason: "invalid_session" });
  assert.deepEqual(parseInstagramCompletionContext({
    metaStatus: "connected",
    authorizationSessionId: "opaque-session",
    flowWorkspaceId: "workspace-a",
  }, now), { ok: false, reason: "invalid_status" });
});

test("temporary Instagram completion context survives sign-in in session scope and expires after ten minutes", () => {
  const values = new Map<string, string>();
  const previousSessionStorage = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
  try {
    const now = Date.parse("2026-08-17T10:00:00.000Z");
    saveInstagramCompletionContext({
      authorizationSessionId: "opaque-session",
      flowWorkspaceId: "workspace-a",
      expiresAt: now + INSTAGRAM_COMPLETION_TTL_MS,
    });
    assert.equal(readInstagramCompletionContext(now)?.authorizationSessionId, "opaque-session");
    assert.equal(readInstagramCompletionContext(now + INSTAGRAM_COMPLETION_TTL_MS), null);
  } finally {
    if (previousSessionStorage) {
      Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: previousSessionStorage });
    } else {
      Reflect.deleteProperty(globalThis, "sessionStorage");
    }
  }
});

test("canonical verification accepts only a connected Instagram binding for the confirmed account", () => {
  const connection = (status: string, externalAccountId: string, provider = "instagram") => ({
    id: `${provider}-${externalAccountId}`,
    provider,
    status,
    externalAccountId,
    accountName: "YDeck Instagram",
    username: "ydeck17agent",
    imageUrl: null,
    linkedBusinessName: null,
    capabilities: [],
    inboundIngestionEnabled: true,
    automatedRepliesEnabled: false,
    connectedAt: null,
    disconnectedAt: null,
    authorizationExpiresAt: null,
    lastInboundEventAt: null,
    lastOutboundDeliveryAt: null,
    lastHealthCheckAt: null,
    lastHealthyAt: null,
    lastErrorAt: null,
    safeErrorCode: null,
    safeErrorMessage: null,
    revision: 1,
  });
  assert.equal(resolveConnectedInstagramChannel([
    connection("connecting", "ig-selected"),
    connection("active", "ig-other"),
  ], ["ig-selected"]), null);
  assert.equal(resolveConnectedInstagramChannel([
    connection("active", "ig-selected", "facebook"),
    connection("active", "ig-selected"),
  ], ["ig-selected"])?.username, "ydeck17agent");
});

test("Instagram error redirect reasons map to fixed customer-safe copy", () => {
  assert.equal(instagramErrorExperience("cancelled").state, "CANCELLED");
  assert.match(instagramErrorExperience("invalid_state").message, /no longer valid/i);
  assert.match(instagramErrorExperience("permission_missing").message, /permissions required/i);
  assert.equal(instagramErrorExperience("random-provider-stack").reason, "unknown");
  assert.doesNotMatch(instagramErrorExperience("random-provider-stack").message, /random-provider-stack/);
});

test("eligible assets use the active workspace, provider, and authorization session", async () => {
  let requestedUrl = "";
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrl = String(input);
    return jsonResponse({ assets: [] });
  }) as typeof fetch;

  await salesOperatorApi.listInstagramAssets("workspace-a", "authorization-session");
  assert.equal(
    requestedUrl,
    "/api/v1/workspaces/workspace-a/sales-operator/channels/meta/assets?provider=instagram&authorizationSessionId=authorization-session",
  );
});

test("asset sanitization retains only safe fields and HTTPS images", () => {
  const [asset] = sanitizeInstagramAssets([{
    provider: "instagram",
    externalAccountId: "ig-safe-id",
    name: "YDeck Shop",
    username: "ydeck.shop",
    imageUrl: "javascript:alert(1)",
    linkedBusinessName: "YDeck Business",
    capabilities: ["receive_messages", "send_text"],
    tokenExpiresAt: null,
    credentialId: "must-not-survive",
    authorizationGrantId: "must-not-survive",
    accessToken: "must-not-survive",
  } as never]);

  assert.deepEqual(asset, {
    provider: "instagram",
    externalAccountId: "ig-safe-id",
    name: "YDeck Shop",
    username: "ydeck.shop",
    imageUrl: null,
    linkedBusinessName: "YDeck Business",
    capabilities: ["receive_messages", "send_text"],
    tokenExpiresAt: null,
  });
  assert.equal(safeProviderImageUrl("https://cdn.example.com/profile.jpg"), "https://cdn.example.com/profile.jpg");
  assert.equal(safeProviderImageUrl("http://cdn.example.com/profile.jpg"), null);
});

test("confirm sends only selected external account IDs and never automation settings", async () => {
  let requestBody: Record<string, unknown> | null = null;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    requestBody = JSON.parse(String(init?.body));
    return jsonResponse({ connections: [] }, 201);
  }) as typeof fetch;

  await salesOperatorApi.confirmInstagramAssets("workspace-a", "authorization-session", ["ig-1", "ig-2"]);
  assert.deepEqual(requestBody, {
    authorizationSessionId: "authorization-session",
    provider: "instagram",
    externalAccountIds: ["ig-1", "ig-2"],
  });
  assert.equal(Object.hasOwn(requestBody ?? {}, "automatedRepliesEnabled"), false);
});

test("channel management helpers use the exact workspace-scoped endpoints", async () => {
  const calls: Array<{ url: string; method: string; body: unknown }> = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    return jsonResponse({ id: "connection-a" });
  }) as typeof fetch;

  await salesOperatorApi.testChannelConnection("workspace-a", "connection-a");
  await salesOperatorApi.refreshChannelAuthorization("workspace-a", "connection-a");
  await salesOperatorApi.pauseChannel("workspace-a", "connection-a");
  await salesOperatorApi.resumeChannel("workspace-a", "connection-a");
  await salesOperatorApi.updateChannelSettings("workspace-a", "connection-a", true);
  await salesOperatorApi.disconnectChannel("workspace-a", "connection-a");

  assert.deepEqual(calls.map((call) => [call.method, call.url]), [
    ["POST", "/api/v1/workspaces/workspace-a/sales-operator/channels/connection-a/test"],
    ["POST", "/api/v1/workspaces/workspace-a/sales-operator/channels/connection-a/refresh"],
    ["POST", "/api/v1/workspaces/workspace-a/sales-operator/channels/connection-a/pause"],
    ["POST", "/api/v1/workspaces/workspace-a/sales-operator/channels/connection-a/resume"],
    ["PATCH", "/api/v1/workspaces/workspace-a/sales-operator/channels/connection-a/settings"],
    ["DELETE", "/api/v1/workspaces/workspace-a/sales-operator/channels/connection-a"],
  ]);
  assert.deepEqual(calls[4]?.body, { automatedRepliesEnabled: true });
  assert.equal(calls[0]?.body, null);
});

test("successful connection changes reload overview, runtime, and configuration", async () => {
  const requested: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requested.push(String(input));
    return jsonResponse({});
  }) as typeof fetch;
  await salesOperatorApi.reloadSalesOperatorDependents("workspace-a");
  assert.deepEqual(requested.sort(), [
    "/api/v1/workspaces/workspace-a/sales-operator/configuration",
    "/api/v1/workspaces/workspace-a/sales-operator/overview",
    "/api/v1/workspaces/workspace-a/sales-operator/runtime",
  ]);
});

test("safe Sales Operator errors redact raw provider details and retain support IDs", () => {
  const safe = safeSalesOperatorError(new YDeckApiError({
    code: "META_PERMISSION_MISSING",
    message: "raw Meta response with token=secret",
    status: 403,
    requestId: "req-safe-123",
  }));
  assert.equal(safe.message, "Required Meta messaging permissions were not approved.");
  assert.equal(safe.message.includes("token=secret"), false);
  assert.equal(safe.requestId, "req-safe-123");

  const unknown = safeSalesOperatorError(new YDeckApiError({
    code: "UNKNOWN_META_FAILURE",
    message: "provider stack trace and ciphertext",
    status: 500,
  }));
  assert.equal(unknown.message.includes("provider stack trace"), false);
  assert.equal(unknown.message.includes("ciphertext"), false);
});

test("Channels UI covers eligibility, empty state, confirmation, permissions, and provider preservation", async () => {
  // The page and the card are one component since the port from the mock.
  const page = await readFile(new URL("../components/sales-operator/ChannelsView.tsx", import.meta.url), "utf8");
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const card = page;

  // The words are in the dictionary; the page names them by key.
  assert.match(page, /t\("channels\.empty\.text"\)/);
  assert.match(en["channels.empty.text"], /eligible professional account linked through Meta/);
  assert.match(selection, /No eligible Instagram Professional account/);
  assert.match(selection, /automated replies will remain off/i);
  assert.match(selection, /safeError\.remediation/);
  assert.match(card, /t\("channels\.automation\.title"\)/);
  assert.equal(en["channels.automation.title"], "Enable automated replies?");
  assert.match(card, /t\("channels\.disconnect\.text"\)/);
  assert.match(en["channels.disconnect.text"], /Customers, leads, conversations, messages, and audit history are not deleted/);
  assert.match(en["channels.disconnect.text"], /removed from your channels/);
  // The permission gate must still be explained, but in plain language:
  // internal identifiers never appear in user-facing copy.
  // The permission gate is explained without naming an internal identifier.
  assert.match(card, /t\("channels\.reason\.member"\)/);
  assert.equal(en["channels.reason.member"], "Only owners and admins can connect channels");
  assert.doesNotMatch(card, /sales_operator\.channel\.manage/);
  assert.match(page, /facebookConnections/);
  assert.match(page, /telegramConnections/);
  assert.match(page, /otherConnections/);
});

test("OAuth query data is consumed, replaced, and excluded from auth return persistence", async () => {
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const auth = await readFile(new URL("../src/providers/auth-provider.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/sales-operator/layout.tsx", import.meta.url), "utf8");

  assert.match(selection, /captureInstagramCompletionContext/);
  assert.match(selection, /function removeSensitiveQuery/);
  assert.match(selection, /window\.history\.replaceState\(window\.history\.state, "", INSTAGRAM_RETURN_PATH\)/);
  assert.match(selection, /consumedRef/);
  assert.match(layout, /preserveInstagramCompletionContext/);
  assert.match(auth, /preserveSearchParams \? searchParams\.toString\(\) : ""/);
  assert.doesNotMatch(selection, /localStorage|console\.|analytics|telemetry/);
});

test("workspace switching clears temporary authorization and stale results cannot populate another workspace", async () => {
  const provider = await readFile(new URL("../src/providers/sales-operator-channels-provider.tsx", import.meta.url), "utf8");
  assert.match(provider, /clearInstagramAuthorization\(\);[\s\S]*void refreshChannels\(\)/);
  assert.match(provider, /activeController\.current\?\.abort\(\)/);
  assert.match(provider, /currentWorkspaceIdRef\.current !== workspaceId/);
  assert.match(provider, /connectionsWorkspaceId === currentWorkspaceId \? connections : \[\]/);
  assert.match(provider, /isKnownConnection\(visibleConnections, connectionId\)/);
  assert.match(provider, /agents\.sales_operator\.instagram_enabled/);
  assert.match(provider, /!instagramEnabled/);
  assert.doesNotMatch(provider, /fallbackWorkspace|workspaces\[0\]/);
});

test("duplicate begin, asset, confirm, and connection mutations are guarded", async () => {
  const provider = await readFile(new URL("../src/providers/sales-operator-channels-provider.tsx", import.meta.url), "utf8");
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  assert.match(provider, /beginPromise\.current/);
  assert.match(provider, /assetLoadPromise\.current/);
  assert.match(provider, /confirmPromise\.current/);
  assert.match(provider, /\["instagram:confirm", "instagram:verify"\]\.includes/);
  assert.match(provider, /connectionActionPromises\.current/);
  assert.match(provider, /activeConnectionAction\.current/);
  assert.match(selection, /submissionRef\.current/);
  assert.match(selection, /completionContext\.confirmationStarted && !submissionRef\.current/);
  assert.match(selection, /disabled=\{!canConfirm \|\| !selectedId \|\| Boolean\(pendingAction\) \|\| submissionRef\.current\}/);
});

test("Instagram return UI exposes the full state machine, single and multiple account confirmation, and canonical success", async () => {
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const provider = await readFile(new URL("../src/providers/sales-operator-channels-provider.tsx", import.meta.url), "utf8");
  const completion = await readFile(new URL("../src/lib/instagram-oauth-completion.ts", import.meta.url), "utf8");
  for (const state of ["INITIALIZING", "AUTH_REQUIRED", "LOADING_ASSETS", "ASSET_SELECTION", "CONFIRMING", "VERIFYING_CHANNEL", "CONNECTED", "CANCELLED", "ERROR", "EXPIRED"]) {
    assert.match(`${completion}\n${selection}`, new RegExp(state));
  }
  assert.match(selection, /assets\.length === 1 \? "Connect Instagram" : "Connect selected account"/);
  assert.match(selection, /type="radio"/);
  assert.match(selection, /setSelectedId\(asset\.externalAccountId\)/);
  assert.match(provider, /salesOperatorApi\.listChannelConnections\(workspaceId\)/);
  assert.match(provider, /resolveConnectedInstagramChannel\(channelResponse\.connections, selectedIds\)/);
  assert.match(selection, /<h1 id="instagram-connected-title">Instagram connected<\/h1>/);
});

test("authentication resume and safe error route preserve completion without exposing the session in auth URLs", async () => {
  const auth = await readFile(new URL("../src/providers/auth-provider.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/sales-operator/layout.tsx", import.meta.url), "utf8");
  const signIn = await readFile(new URL("../app/auth/sign-in/sign-in-client.tsx", import.meta.url), "utf8");
  const errorPage = await readFile(new URL("../components/sales-operator/InstagramOAuthError.tsx", import.meta.url), "utf8");
  const returnRoute = await readFile(new URL("../app/sales-operator/channels/instagram/return/page.tsx", import.meta.url), "utf8");
  const errorRoute = await readFile(new URL("../app/connect/instagram/error/page.tsx", import.meta.url), "utf8");
  assert.match(auth, /captureInstagramCompletionContext/);
  assert.match(layout, /preserveSearchParams=\{false\}/);
  assert.match(signIn, /Sign in to finish connecting Instagram/);
  assert.match(errorPage, /instagramErrorExperience\(searchParams\.get\("reason"\)\)/);
  assert.doesNotMatch(signIn, /authorizationSessionId/);
  assert.match(returnRoute, /referrer: "no-referrer"/);
  assert.match(errorRoute, /referrer: "no-referrer"/);
});

test("Desktop continuation is guarded and uses only the allowlisted contract", async () => {
  const completion = await readFile(new URL("../src/lib/instagram-oauth-completion.ts", import.meta.url), "utf8");
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  assert.equal(INSTAGRAM_DESKTOP_CHANNELS_URL, "ydeck://sales-operator/channels");
  assert.match(completion, /NEXT_PUBLIC_YDECK_DESKTOP_DEEP_LINK_ENABLED === "true"/);
  assert.match(selection, /desktopEnabled \?/);
  assert.doesNotMatch(`${completion}\n${selection}`, /ydeck:\/\/(?:instagram|oauth)/);
});

test("frontend state and UI never handle OAuth codes, Meta tokens, grants, credentials, or raw IDs as primary copy", async () => {
  const provider = await readFile(new URL("../src/providers/sales-operator-channels-provider.tsx", import.meta.url), "utf8");
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const card = await readFile(new URL("../components/sales-operator/ChannelsView.tsx", import.meta.url), "utf8");
  const combined = `${provider}\n${selection}\n${card}`;
  assert.doesNotMatch(combined, /authorizationCode|accessToken|credentialId|authorizationGrantId|ciphertext|grantedScopes/);
  assert.doesNotMatch(card, /connection\.externalAccountId/);
});

test("the exact Sales Operator package and worker model is used without a Sales Agent package", async () => {
  const api = await readFile(new URL("../src/api/sales-operator/index.ts", import.meta.url), "utf8");
  const shell = await readFile(new URL("../components/sales-operator/SalesOperatorShell.tsx", import.meta.url), "utf8");
  const files = `${api}\n${shell}`;
  assert.match(files, /ydeck\.sales-operator/);
  assert.match(files, /Sales Operator/);
  assert.match(files, /sales\.operator\.v1/);
  assert.match(files, /Sales Agent/);
  assert.doesNotMatch(files, /ydeck\.sales-agent/);
});

test("responsive and accessibility contracts are present on channel and asset controls", async () => {
  const styles = await readFile(new URL("../app/sales-operator/sales-operator.css", import.meta.url), "utf8");
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const card = await readFile(new URL("../components/sales-operator/ChannelsView.tsx", import.meta.url), "utf8");
  assert.match(styles, /@media \(max-width: 1020px\)/);
  assert.match(styles, /@media \(max-width: 760px\)/);
  assert.match(styles, /@media \(max-width: 480px\)/);
  assert.match(styles, /prefers-reduced-motion/);
  assert.match(styles, /:focus-visible|:focus-within/);
  assert.match(selection, /<fieldset>/);
  assert.match(selection, /type="radio"/);
  assert.match(card, /aria-live="polite"/);
  assert.match(card, /ConfirmationDialog/);
});

test("the web return reads what Cloud actually sends: metaStatus=success with completionId", () => {
  const values = new Map<string, string>();
  const previousSessionStorage = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    },
  });
  try {
    const now = Date.parse("2026-10-24T10:00:00.000Z");
    const parsed = captureInstagramCompletionContext(
      new URLSearchParams("flowWorkspaceId=workspace-a&metaStatus=success&completionId=opaque_completion_123"),
      now,
    );
    assert.deepEqual(parsed, {
      ok: true,
      context: { authorizationSessionId: "opaque_completion_123", flowWorkspaceId: "workspace-a", expiresAt: now + INSTAGRAM_COMPLETION_TTL_MS },
    });
    assert.equal(readInstagramCompletionContext(now)?.authorizationSessionId, "opaque_completion_123");
  } finally {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: previousSessionStorage });
  }
});

test("a failed or cancelled authorization returned to the web shows its own message", () => {
  assert.equal(instagramCallbackFailure(new URLSearchParams("metaStatus=success&completionId=x")), null);
  const cancelled = instagramCallbackFailure(new URLSearchParams("flowWorkspaceId=w&metaStatus=error&reason=cancelled"));
  assert.equal(cancelled?.reason, "cancelled");
  assert.match(cancelled?.message ?? "", /cancelled/i);
  assert.equal(instagramCallbackFailure(new URLSearchParams("metaStatus=error&reason=<script>"))?.reason, "unknown");
});

test("an Instagram approval left unconfirmed is offered again on Channels, only for its own workspace", () => {
  const values = new Map<string, string>();
  const previousSessionStorage = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
  try {
    const now = Date.parse("2026-12-14T13:58:56.000Z");
    const context = {
      authorizationSessionId: "opaque-session",
      flowWorkspaceId: "workspace-a",
      expiresAt: now + INSTAGRAM_COMPLETION_TTL_MS,
    };
    saveInstagramCompletionContext(context);
    // The person opened Workflow before pressing Connect: Channels must not look empty.
    assert.equal(pendingInstagramCompletion("workspace-a", now)?.authorizationSessionId, "opaque-session");
    assert.equal(pendingInstagramCompletion("workspace-b", now), null);
    assert.equal(pendingInstagramCompletion("workspace-a", now + INSTAGRAM_COMPLETION_TTL_MS), null);

    saveInstagramCompletionContext(markInstagramConfirmationStarted(context, ["ig-1"]));
    assert.equal(pendingInstagramCompletion("workspace-a", now), null);
  } finally {
    if (previousSessionStorage) {
      Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: previousSessionStorage });
    } else {
      Reflect.deleteProperty(globalThis, "sessionStorage");
    }
  }
});

test("the confirm step says the account is not connected yet and never fails silently", async () => {
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const provider = await readFile(new URL("../src/providers/sales-operator-channels-provider.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../components/sales-operator/ChannelsView.tsx", import.meta.url), "utf8");

  assert.match(selection, /Finish connecting Instagram/);
  assert.match(selection, /isn’t connected to/);
  // A press with no request must show why, not return with nothing on screen.
  assert.doesNotMatch(selection, /if \(!completionContext \|\| !selectedAsset[^\n]*\) return;/);
  assert.match(selection, /if \(!completionContext\) \{\s*setCallbackError/);
  // Every confirm refusal that sends nothing to Cloud names its reason.
  const confirmBody = provider.slice(provider.indexOf("const confirmInstagramAssets"), provider.indexOf("const run = (async () => {\n      setPendingAction(\"instagram:confirm\")"));
  assert.doesNotMatch(confirmBody, /\) return null;/);
  assert.match(confirmBody, /return refuse\(/);
  // Channels offers to finish an approval that was left unconfirmed.
  assert.match(page, /pendingInstagramCompletion\(workspace\.id\)/);
  assert.match(page, /t\("channels\.pending\.action"\)/);
  assert.equal(en["channels.pending.action"], "Finish connecting");
});

test("one Instagram account connects without a second press; a choice or problem still shows the page", async () => {
  const selection = await readFile(new URL("../components/sales-operator/InstagramAssetSelection.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../components/sales-operator/ChannelsView.tsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../app/sales-operator/sales-operator.css", import.meta.url), "utf8");

  const ready = selection.slice(selection.indexOf("const autoConfirmReady"), selection.indexOf("useEffect(() => {\n    if (!autoConfirmReady"));
  // Only exactly one eligible account, with permission, an untouched approval
  // and no error, connects by itself.
  assert.match(ready, /assets\.length === 1/);
  assert.match(ready, /canConfirm/);
  assert.match(ready, /!instagramAuthorization\.error/);
  assert.match(ready, /!completionContext\?\.confirmationStarted/);
  assert.match(ready, /!submissionRef\.current/);
  // It starts once, through the same authenticated confirm call.
  assert.match(selection, /if \(!autoConfirmReady \|\| autoConfirmRef\.current\) return;\s*autoConfirmRef\.current = true;\s*void confirmSelection\(\);/);
  // Several accounts still offer a choice.
  assert.match(selection, /assets\.length === 1 \? "Connect Instagram" : "Connect selected account"/);
  // A failed confirm stays on its error instead of returning to the selection.
  assert.match(selection, /if \(instagramAuthorization\.error && submissionRef\.current\) return;/);
  // Success lands on Channels with a one-time note; desktop keeps its hand-off.
  assert.match(selection, /if \(!isDesktopDeepLinkEnabled\(\)\) \{\s*\/\/[^\n]*\n\s*noteInstagramJustConnected\(workspace\.id\);\s*router\.replace\("\/sales-operator\/channels"\);/);
  assert.match(page, /takeInstagramJustConnected\(workspace\.id\)/);
  assert.equal(en["channels.connected.title"], "Instagram connected");
  // The button link keeps light text on its dark background.
  assert.match(styles, /\.console a\.account-button--primary,\s*\.console a\.account-button--primary:hover \{\s*color: var\(--account-accent-ink\);/);
});

test("the just-connected note is read once and only for its own workspace", () => {
  const values = new Map<string, string>();
  const previous = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    },
  });
  try {
    noteInstagramJustConnected("ws-1", 1_000);
    assert.equal(takeInstagramJustConnected("ws-1", 2_000), true);
    assert.equal(takeInstagramJustConnected("ws-1", 2_000), false);
    noteInstagramJustConnected("ws-1", 1_000);
    assert.equal(takeInstagramJustConnected("ws-2", 2_000), false);
    noteInstagramJustConnected("ws-1", 1_000);
    assert.equal(takeInstagramJustConnected("ws-1", 1_000 + 6 * 60 * 1000), false);
  } finally {
    if (previous) {
      Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: previous });
    } else {
      Reflect.deleteProperty(globalThis, "sessionStorage");
    }
  }
});

test("a disconnected channel leaves the Channels list instead of showing as paused", async () => {
  const base = {
    provider: "instagram", externalAccountId: "ig-1", accountName: "Shop", username: "shop",
    inboundIngestionEnabled: true, automatedRepliesEnabled: false, connectedAt: null, disconnectedAt: null,
    authorizationExpiresAt: null,
  };
  const connections = [
    { ...base, id: "live", status: "active" },
    { ...base, id: "paused", status: "paused" },
    { ...base, id: "gone", status: "disconnected", inboundIngestionEnabled: false, disconnectedAt: "2026-12-16T19:00:00.000Z" },
  ] as unknown as Parameters<typeof liveChannelConnections>[0];
  // Pause is its own action and stays listed; only the disconnected one leaves.
  assert.deepEqual(liveChannelConnections(connections).map((connection) => connection.id), ["live", "paused"]);

  // Every list the provider keeps goes through the filter.
  const provider = await readFile(new URL("../src/providers/sales-operator-channels-provider.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(provider, /setConnections\((?:response|channelResponse)\.connections\)/);
  assert.match(provider, /setConnections\(liveChannelConnections\(response\.connections\)\)/);
  assert.match(provider, /setConnections\(liveChannelConnections\(channelResponse\.connections\)\)/);
  // Disconnect still calls DELETE, not pause.
  assert.match(provider, /disconnectConnection: \(connectionId\) => runConnectionAction\(connectionId, "disconnect", salesOperatorApi\.disconnectChannel\)/);

  const page = await readFile(new URL("../components/sales-operator/ChannelsView.tsx", import.meta.url), "utf8");
  assert.match(page, /if \(channel\.status === "disconnected"\) return "unknown";\s*if \(channel\.safeErrorCode\)/);
  assert.match(page, /t\("channels\.disconnect\.title", \{ account: accountLabel \}\)/);
  assert.match(page, /t\("channels\.disconnected\.title"/);
  assert.equal(ru["channels.disconnect.title"], "Отключить {account}?");
  assert.match(ru["channels.disconnected.title"] ?? "", /отключён/);
});

test("the Автоответы switch says why it can't be turned on", async () => {
  const view = await readFile("components/sales-operator/ChannelsView.tsx", "utf8");
  const provider = await readFile("src/providers/sales-operator-channels-provider.tsx", "utf8");
  // A paused channel keeps the switch off and says to resume it first.
  assert.match(view, /disabled=\{disabled \|\| paused\}/);
  assert.match(view, /paused && !channel\.automatedRepliesEnabled \? <small>\{t\("channels\.auto\.pausedHint"\)\}/);
  // A failed change is shown on the card it belongs to, with the server's code.
  assert.match(provider, /setConnectionActionError\(\{ connectionId, action, error: safeError \}\)/);
  assert.match(view, /connectionActionError\?\.connectionId === channel\.id/);
  assert.match(view, /actionError\?\.action === "automation" && actionError\.error\.code === "SALES_OPERATOR_FEATURE_DISABLED"/);
  // Neither direction of the switch leaves an unhandled rejection behind.
  assert.match(view, /setAutomatedReplies\(channel\.id, true\)\.catch\(\(\) => undefined\)/);
  assert.match(view, /setAutomatedReplies\(channel\.id, false\)\.catch\(\(\) => undefined\)/);
  assert.equal(ru["channels.auto.pausedHint"], "Возобновите канал, чтобы включить автоответы.");
  assert.equal(ru["channels.auto.blocked.title"], "Автоответы выключены на сервере YDeck");
});
