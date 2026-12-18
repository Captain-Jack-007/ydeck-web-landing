"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/console/IconSprite";
import * as activityApi from "@/src/api/sales-operator/activity";
import type { ActivityEvent, ActorKind } from "@/src/api/sales-operator/activity";
import type { MessageKey } from "@/src/i18n/keys";
import { initials } from "@/src/lib/initials";
import { useAuth } from "@/src/providers/auth-provider";
import { useI18n } from "@/src/providers/i18n-provider";
import { useWorkspace } from "@/src/providers/workspace-provider";
import { Bone, Loading } from "@/components/console/Skeleton";

/**
 * Activity log, ported from V.activity() in docs/redesign/ydeck-console.html.
 *
 * The Agent / People / System filter is applied in the browser, because the
 * server rejects `?actor=` (400) and offers only `?action=`. That is fine for a
 * page but not across pages: the counts reflect what has been loaded, so the
 * filter sits beside "Load more" rather than pretending to be exhaustive. A
 * server-side actor filter is on the request list.
 */

const FILTERS: [ActorKind | "all", MessageKey][] = [
  ["all", "activity.filter.all"], ["agent", "activity.filter.agent"], ["person", "activity.filter.person"], ["system", "activity.filter.system"],
];

const PAGE = 50;

export function ActivityView() {
  const { t, tm, locale } = useI18n();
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
  const groups = useMemo(() => activityApi.groupByDay(visible, new Date(), locale), [locale, visible]);

  return (
    <>
      <div className="page-h">
        <div>
          <h1>{t("activity.title")}</h1>
          <p>{t("activity.subtitle")}</p>
        </div>
        <div className="end">
          <div className="seg" role="group" aria-label={t("activity.filter")}>
            {FILTERS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {t(label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        {status === "loading" ? (
          <Loading label={t("activity.title")}>
            <ul className="sk-rows">
              {Array.from({ length: 6 }, (_, index) => (
                <li key={index}>
                  <Bone w={40} h={10} />
                  <Bone w={28} h={28} r={999} />
                  <span className="sk-lines"><Bone w={`${72 - (index % 3) * 12}%`} h={12} /></span>
                </li>
              ))}
            </ul>
          </Loading>
        ) : status === "error" ? (
          <div className="empty" role="alert">
            <div className="empty-mark"><Icon name="i-alert" /></div>
            <b>{t("activity.error.title")}</b>
            <p>{t("leads.error.failed.text")}</p>
            <button className="btn" type="button" onClick={() => { setStatus("loading"); load().catch(() => setStatus("error")); }}>
              {t("common.tryAgain")}
            </button>
          </div>
        ) : status === "ready" && groups.length === 0 ? (
          <div className="empty">
            <div className="empty-mark"><Icon name="i-activity" /></div>
            <b>{t("activity.empty.title")}</b>
            <p>{t("activity.empty.text")}</p>
          </div>
        ) : (
          <>
            <ul className="tl">
              {groups.map((group) => (
                <div key={group.day} style={{ display: "contents" }}>
                  <li className="day">{tm(group.label)}</li>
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
                          {tm(activityApi.activityLabel(event))}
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
                  {t(loadingMore ? "activity.loadingMore" : "activity.loadMore")}
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
