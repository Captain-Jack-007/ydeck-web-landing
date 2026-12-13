import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { revokeAllSessions } from "@/src/api/account";
import { listInvoices } from "@/src/api/billing";
import { clearApiAccessToken, setApiAccessToken } from "@/src/api/client";
import { approvePairing } from "@/src/api/devices";
import { listWorkspaceMembers } from "@/src/api/workspace";

/**
 * Each of these read or sent a field name the server does not use, so the
 * screen showed placeholders ("Workspace member", "Email unavailable") or the
 * request was refused, with no error anywhere.
 */

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  clearApiAccessToken();
});

function respondWith(body: unknown, capture?: (url: string, init?: RequestInit) => void) {
  setApiAccessToken("token");
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capture?.(String(input), init);
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

test("workspace members show the person nested under `user`", async () => {
  respondWith([
    {
      id: "m1",
      role: "owner",
      status: "active",
      joinedAt: "2026-10-01T00:00:00.000Z",
      user: { id: "u1", email: "aziza@example.com", displayName: "Aziza", avatarUrl: null },
    },
  ]);
  const [member] = await listWorkspaceMembers("ws");
  assert.equal(member?.displayName, "Aziza");
  assert.equal(member?.email, "aziza@example.com");
  assert.equal(member?.userId, "u1");
});

test("invoice paging is derived from the server's totalPages", async () => {
  respondWith({ items: [], page: 1, limit: 25, total: 30, totalPages: 2 });
  assert.equal((await listInvoices("ws", 1)).hasNextPage, true);
  respondWith({ items: [], page: 2, limit: 25, total: 30, totalPages: 2 });
  assert.equal((await listInvoices("ws", 2)).hasNextPage, false);
});

test("pairing approval accepts a universal macOS build", async () => {
  respondWith({
    status: "approved",
    device: { name: "MacBook", platform: "macos", architecture: "universal", appVersion: "1.4.0", releaseChannel: "stable" },
  });
  const approval = await approvePairing("ABCD-1234");
  assert.equal(approval.device.architecture, "universal");
});

test("sign out all sessions sends `currentPassword`, the field the strict server schema accepts", async () => {
  let body: unknown;
  respondWith(null, (_url, init) => { body = JSON.parse(String(init?.body)); });
  await revokeAllSessions({ confirmation: "REVOKE", currentPassword: "secret" });
  assert.deepEqual(body, { confirmation: "REVOKE", currentPassword: "secret" });
});
