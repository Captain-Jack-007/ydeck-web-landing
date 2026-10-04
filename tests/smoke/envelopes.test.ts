import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

/**
 * Response envelopes differ per route, and getting one wrong fails silently.
 *
 * Both of these were live bugs found by the first real-API smoke run against
 * the dev seed. Neither threw, logged, or showed an error state: the member
 * count read 0 and the security summary read undefined, so two Home checklist
 * steps simply stayed pending and looked like work the user had not done.
 */

test("the members route returns a bare array, and the client accepts one", async () => {
  const source = await readFile(new URL("../../src/api/workspace/index.ts", import.meta.url), "utf8");
  const fn = source.slice(source.indexOf("export async function listWorkspaceMembers"));
  assert.match(fn, /Array\.isArray\(response\)/);
});

test("the security route wraps its payload in `data`, and the client unwraps it", async () => {
  const source = await readFile(new URL("../../src/api/account/index.ts", import.meta.url), "utf8");
  const fn = source.slice(source.indexOf("/api/v1/account/security") - 400);
  assert.match(fn, /response\.data \?\? response/);
});
