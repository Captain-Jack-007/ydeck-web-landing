"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminNoAccess, adminCan, useAdmin } from "@/components/admin/AdminProvider";
import {
  getAdminUser,
  listAdminUsers,
  setAdminUserStatus,
  type AdminPage,
  type AdminUserDetail,
  type AdminUserRow,
} from "@/src/api/admin";

const STATUSES = [
  { value: "", label: "All" },
  { value: "active", label: "Active" },
  { value: "pending_verification", label: "Not verified" },
  { value: "suspended", label: "Suspended" },
];
const OTHER_STATUS: Record<string, string> = { restricted: "Restricted", deletion_pending: "Deleting", deleted: "Deleted" };

const day = (value?: string | null) => (value ? new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—");
const statusLabel = (status?: string) => (status ? STATUSES.find((item) => item.value === status)?.label ?? OTHER_STATUS[status] ?? status : "—");
const statusTone = (status?: string) => (status === "active" ? "ok" : status === "suspended" ? "warn" : "idle");

/** Every account, newest first, with search, a status filter and suspend or restore. */
export function UsersView() {
  const admin = useAdmin();
  const canRead = adminCan(admin, "users.read");
  const canUpdate = adminCan(admin, "users.update");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminPage<AdminUserRow> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    return listAdminUsers({ page, search: query, status })
      .then(setData)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Users couldn't load"));
  }, [page, query, status]);

  useEffect(() => { if (canRead) void load(); }, [canRead, load]);

  if (!canRead) return <AdminNoAccess what="users" />;

  return (
    <div className="stack">
      <div className="card">
        <div className="card-h">
          <h2>Users</h2>
          {data ? <span className="sub tnum">{data.total.toLocaleString("en-US")} found</span> : null}
          <div className="end">
            <form className="search" role="search" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
              <input aria-label="Search by email or name" placeholder="Email or name" value={search} onChange={(event) => setSearch(event.target.value)} />
            </form>
            <div className="seg" role="group" aria-label="Status">
              {STATUSES.map((item) => (
                <button key={item.value} type="button" aria-pressed={status === item.value} onClick={() => { setPage(1); setStatus(item.value); }}>{item.label}</button>
              ))}
            </div>
          </div>
        </div>
        {error ? <div className="card-b" role="alert">{error}</div> : null}
        {data ? (
          data.items.length ? (
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Email</th>
                    <th scope="col">Name</th>
                    <th scope="col">Status</th>
                    <th scope="col">Email verified</th>
                    <th scope="col" className="num">Workspaces</th>
                    <th scope="col">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((user) => (
                    <tr key={user.id}>
                      <td><button className="link" type="button" onClick={() => setOpenId(user.id)}>{user.email ?? user.id}</button></td>
                      <td>{user.displayName || "—"}</td>
                      <td><span className={`pill ${statusTone(user.status)}`}>{statusLabel(user.status)}</span></td>
                      <td>{user.emailVerifiedAt ? day(user.emailVerifiedAt) : "No"}</td>
                      <td className="num tnum">{user.workspaceCount}</td>
                      <td>{day(user.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="card-b muted">No users match.</div>
        ) : !error ? <div className="card-b muted">Loading…</div> : null}
        {data && data.totalPages > 1 ? (
          <div className="card-b" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button className="btn sm" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="muted tnum">Page {data.page} of {data.totalPages}</span>
            <button className="btn sm" type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        ) : null}
      </div>

      {openId ? <UserPanel key={openId} userId={openId} canUpdate={canUpdate} selfId={admin.user?.id ?? null} onClose={() => setOpenId(null)} onChanged={() => void load()} /> : null}
    </div>
  );
}

function UserPanel({ userId, canUpdate, selfId, onClose, onChanged }: {
  userId: string;
  canUpdate: boolean;
  selfId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getAdminUser(userId).then(setDetail).catch((reasonError: unknown) => setError(reasonError instanceof Error ? reasonError.message : "User couldn't load"));
  }, [userId]);

  const user = detail?.user;
  const next = user?.status === "suspended" ? "active" : "suspended";
  const isSelf = selfId !== null && selfId === userId;

  async function change() {
    if (!user || reason.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const result = await setAdminUserStatus(user.id, next, reason.trim());
      setDetail({ ...detail!, user: { ...user, ...result.user } });
      setReason("");
      onChanged();
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : "The change didn't go through");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" aria-live="polite">
      <div className="card-h">
        <h2>{user?.email ?? "User"}</h2>
        <div className="end"><button className="btn sm" type="button" onClick={onClose}>Close</button></div>
      </div>
      {error ? <div className="card-b" role="alert">{error}</div> : null}
      {detail && user ? (
        <div className="card-b stack">
          <dl className="kv">
            <dt>Name</dt><dd>{user.displayName || "—"}</dd>
            <dt>Status</dt><dd>{statusLabel(user.status)}</dd>
            <dt>Joined</dt><dd>{day(user.createdAt)}</dd>
            <dt>Last signed in</dt><dd>{day(user.lastAuthenticatedAt)}</dd>
            <dt>Sessions</dt><dd>{detail.sessions.map((row) => `${row.count} ${row.status}`).join(", ") || "None"}</dd>
          </dl>
          <div>
            <b>Workspaces</b>
            {detail.workspaces.length ? (
              <ul className="admin-list">
                {detail.workspaces.map((workspace, index) => (
                  <li key={workspace.id ?? index}>{workspace.name ?? workspace.id} · {workspace.role ?? "member"} · {workspace.status ?? "—"}</li>
                ))}
              </ul>
            ) : <p className="muted">No workspaces.</p>}
          </div>
          {canUpdate && !isSelf && (user.status === "active" || user.status === "suspended") ? (
            <div className="field">
              <label htmlFor="admin-reason">{next === "suspended" ? "Suspend this account" : "Restore this account"}</label>
              <small>{next === "suspended" ? "They are signed out everywhere and can't sign in until restored." : "They can sign in again."} The reason is kept in the audit log.</small>
              <input id="admin-reason" className="input" placeholder="Reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} />
              <div>
                <button className={next === "suspended" ? "btn danger" : "btn primary"} type="button" disabled={busy || reason.trim().length < 3} onClick={() => void change()}>
                  {busy ? "Saving…" : next === "suspended" ? "Suspend" : "Restore"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : !error ? <div className="card-b muted">Loading…</div> : null}
    </div>
  );
}
