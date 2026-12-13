import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

/**
 * The provider is a client component with real effects, and the suite has no
 * DOM renderer, so these assert the structure that made the bug possible rather
 * than the behaviour. The failure they guard is severe and silent: the
 * workspace never resolves, so every workspace-scoped endpoint is never
 * requested and three screens sit on skeletons forever.
 */

test("workspace loading cancels through effect cleanup, not a shared counter", async () => {
  const provider = await readFile(new URL("../src/providers/workspace-provider.tsx", import.meta.url), "utf8");

  const effectStart = provider.indexOf("if (authStatus !== \"authenticated\") {");
  const effectEnd = provider.indexOf("const refreshWorkspace = useCallback");
  assert.ok(effectStart > 0 && effectEnd > effectStart, "the load effect should precede the manual refresh");
  const effect = provider.slice(effectStart, effectEnd);

  // Cancellation must be per-run and paired with its own cleanup, so that
  // whatever cancels a run is the same thing that starts its replacement.
  assert.match(effect, /let cancelled = false;/);
  assert.match(effect, /return \(\) => \{ cancelled = true; \};/);
  assert.match(effect, /if \(cancelled\) return;/);

  // A shared counter in the effect is the bug: the unauthenticated early return
  // consumed an id and stranded an in-flight fetch with no replacement.
  assert.doesNotMatch(effect, /workspaceRequestId/);
});

test("the load effect re-runs for every input that can change the answer", async () => {
  const provider = await readFile(new URL("../src/providers/workspace-provider.tsx", import.meta.url), "utf8");
  const deps = provider.match(/\}, \[applyCurrent, authStatus, sessionVersion, user\?\.id, user\?\.status\]\);/g) ?? [];
  assert.ok(deps.length >= 1, "sign-in, session refresh, user change and account status (deletion cancelled) must all re-resolve the workspace");
});

test("loading keeps the previous workspace so a session refresh does not flicker", async () => {
  const provider = await readFile(new URL("../src/providers/workspace-provider.tsx", import.meta.url), "utf8");
  const effect = provider.slice(
    provider.indexOf("let cancelled = false;"),
    provider.indexOf("const refreshWorkspace = useCallback"),
  );
  const beforeFetch = effect.slice(0, effect.indexOf("loadServerWorkspaceState"));
  assert.doesNotMatch(beforeFetch, /setCurrent\(null\)/);
  assert.match(beforeFetch, /setStatus\("loading"\)/);
});

test("signing out clears the workspace rather than leaving a stale one on screen", async () => {
  const provider = await readFile(new URL("../src/providers/workspace-provider.tsx", import.meta.url), "utf8");
  const guard = provider.slice(
    provider.indexOf("if (authStatus !== \"authenticated\") {"),
    provider.indexOf("let cancelled = false;"),
  );
  assert.match(guard, /setCurrent\(null\)/);
  assert.match(guard, /setWorkspaces\(\[\]\)/);
});
