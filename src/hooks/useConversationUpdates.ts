"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps conversation data fresh.
 *
 * The server has no Sales events yet — Socket.IO with a Redis adapter is server
 * Phase 2.7 — so this polls. Every page goes through this one hook so the
 * switch to a live transport is a change here and nowhere else.
 *
 * Two rules the polling follows:
 *
 *  - Nothing runs while the tab is hidden. A background tab that keeps asking
 *    the server for messages nobody is reading is pure load, and browsers
 *    throttle the timers unpredictably anyway.
 *  - A tick never overlaps the previous one. If a request is slow, the next
 *    tick is skipped rather than queued, so a struggling server does not get a
 *    growing pile of requests.
 */
export function useConversationUpdates(
  refresh: () => Promise<unknown>,
  { intervalMs, enabled = true }: { intervalMs: number; enabled?: boolean },
) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tick = async () => {
      if (cancelled || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        await refreshRef.current();
      } catch {
        // A failed poll is not worth surfacing: the data on screen is still the
        // last good data, and the next tick will try again.
      } finally {
        inFlight = false;
      }
    };

    const schedule = () => {
      if (timer) clearInterval(timer);
      timer = setInterval(() => { void tick(); }, intervalMs);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        // Catch up immediately rather than waiting out the interval.
        void tick();
        schedule();
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    if (document.visibilityState === "visible") schedule();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, intervalMs]);
}

/** How often each surface refreshes while the tab is visible. */
export const CONVERSATION_POLL_MS = {
  list: 10_000,
  thread: 5_000,
} as const;
