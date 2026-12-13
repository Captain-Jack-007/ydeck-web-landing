import assert from "node:assert/strict";
import { test } from "node:test";
import { groupSessions, staleSessionCount } from "@/src/lib/sessions";
import type { AccountSession } from "@/src/api/types";

const session = (overrides: Partial<AccountSession> & { id: string }): AccountSession => ({
  browser: "Chrome",
  platform: "macOS",
  approximateLocation: "Tashkent, UZ",
  lastSeenAt: "2026-10-01T09:00:00Z",
  ...overrides,
});

test("repeat sign-ins from one browser collapse to a single row", () => {
  // The regression this exists for: one laptop signed in 24 times rendered as
  // 24 rows, which reads as a compromised account rather than a tidy-up.
  const groups = groupSessions(Array.from({ length: 24 }, (_, i) => session({ id: `s${i}` })));
  assert.equal(groups.length, 1);
  assert.equal(groups[0].count, 24);
  assert.equal(groups[0].label, "Chrome on macOS");
});

test("a genuinely different sign-in stays its own row", () => {
  const groups = groupSessions([
    session({ id: "a" }),
    session({ id: "b", browser: "Firefox", platform: "Windows", approximateLocation: "Almaty, KZ" }),
  ]);
  assert.equal(groups.length, 2);
  assert.ok(groups.some((group) => group.label === "Firefox on Windows"));
});

test("the same browser in a different place is not merged", () => {
  // Location is the signal a person uses to spot a sign-in they did not make,
  // so merging across it would hide exactly what they are looking for.
  const groups = groupSessions([
    session({ id: "a" }),
    session({ id: "b", approximateLocation: "Almaty, KZ" }),
  ]);
  assert.equal(groups.length, 2);
});

test("the current browser is listed first and keeps its flag", () => {
  const groups = groupSessions([
    session({ id: "old", browser: "Firefox", lastSeenAt: "2026-09-01T09:00:00Z" }),
    session({ id: "now", current: true, lastSeenAt: "2026-08-01T09:00:00Z" }),
  ]);
  assert.equal(groups[0].current, true);
  assert.equal(groups[0].label, "Chrome on macOS");
});

test("a group exposes every session id so signing out clears the whole browser", () => {
  const groups = groupSessions([session({ id: "a" }), session({ id: "b" }), session({ id: "c" })]);
  assert.deepEqual(groups[0].sessions.map((item) => item.id).sort(), ["a", "b", "c"]);
});

test("stale count is sign-ins beyond the newest per browser", () => {
  const groups = groupSessions([
    session({ id: "a" }),
    session({ id: "b" }),
    session({ id: "c", browser: "Firefox" }),
  ]);
  assert.equal(staleSessionCount(groups), 1);
  assert.equal(staleSessionCount(groupSessions([session({ id: "only" })])), 0);
});

test("missing device details degrade to a readable label, never an empty row", () => {
  const groups = groupSessions([{ id: "bare" }]);
  assert.equal(groups[0].label, "Browser session");
  assert.equal(groups[0].detail, "Location unavailable");
});

test("grouping an empty list returns nothing rather than a placeholder group", () => {
  assert.deepEqual(groupSessions([]), []);
});
