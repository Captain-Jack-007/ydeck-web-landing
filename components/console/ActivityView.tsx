"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import * as activityApi from "@/src/api/sales-operator/activity";
import type { ActivityEvent, ActorKind } from "@/src/api/sales-operator/activity";
import { initials } from "@/src/lib/initials";
import { useAuth } from "@/src/providers/auth-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";

/**
 * Activity log, ported from V.activity() in docs/redesign/ydeck-console.html.
 *
 * The Agent / People / System filter is applied in the browser, because the
 * server rejects `?actor=` (400) and offers only `?action=`. That is fine for a
 * page but not across pages: the counts reflect what has been loaded, so the
 * filter sits beside "Load more" rather than pretending to be exhaustive. A
 * server-side actor filter is on the request list.
 */

const FILTERS: [ActorKind | "all", string][] = [
  ["all", "All"], ["agent", "Agent"], ["person", "People"], ["system", "System"],
];

const PAGE = 50;

export function ActivityView() {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? null;

  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [filter, setFilter] = useState<ActorKind | "all">("all");
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const response = await activityApi.listActivity(workspaceId, { limit: PAGE });
    setEvents(response.activity);
    setCursor(response.page.nextCursor);
    setStatus("ready");
  }, [workspaceId]);

  useEffect(() => { load().catch(() => setStatus("error")); }, [load]);

  const loadMore = useCallback(async () => {
    if (!workspaceId || !cursor) return;
    setLoadingMore(true);
    try {
      const response = await activityApi.listActivity(workspaceId, { limit: PAGE, cursor });
      setEvents((previous) => [...previous, ...response.activity]);
      setCursor(response.page.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, workspaceId]);

  const visible = useMemo(
    () => (filter === "all" ? events : events.filter((event) => activityApi.actorKind(event) === filter)),
    [events, filter],
  );
  const groups = useMemo(() => activityApi.groupByDay(visible), [visible]);

  return (
    <>
      <div className="page-h">
        <div>
          <h2>Activity log</h2>
          <p>Everything Sales Agent, your team and the system did in this workspace.</p>
        </div>
        <div className="end">
          <div className="seg" role="group" aria-label="Filter">
            {FILTERS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        {status === "ready" && groups.length === 0 ? (
          <div className="empty">
            <div className="empty-mark"><Icon name="i-activity" /></div>
            <b>No activity yet</b>
            <p>Agent replies, escalations, handoffs and settings changes will be recorded here.</p>
          </div>
        ) : (
          <>
            <ul className="tl">
              {groups.map((group) => (
                <div key={group.day} style={{ display: "contents" }}>
                  <li className="day">{group.day}</li>
                  {group.events.map((event) => {
                    const kind = activityApi.actorKind(event);
                    const detail = activityApi.activityDetail(event);
                    return (
                      <li className="ev" key={event.id}>
                        <time dateTime={event.at}>{activityApi.timeLabel(event.at)}</time>
                        {kind === "agent" ? (
                          <span className="who agent"><svg aria-hidden><use href="#yw" /></svg></span>
                        ) : kind === "person" ? (
                          <span className="who person">
                            {/* Only the signed-in user's name is resolvable; a
                                teammate's id is not something to put on screen. */}
                            {event.actorUserId === user?.id ? initials(user?.displayName) : <Icon name="i-user" size={15} />}
                          </span>
                        ) : (
                          <span className="who system"><Icon name="i-gear" size={15} /></span>
                        )}
                        <div className="tx">
                          {activityApi.activityLabel(event)}
                          {detail ? <small>{detail}</small> : null}
                        </div>
                      </li>
                    );
                  })}
                </div>
              ))}
            </ul>

            {cursor ? (
              <div style={{ padding: "12px 18px" }}>
                <button className="btn sm" type="button" disabled={loadingMore} onClick={() => void loadMore()}>
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
