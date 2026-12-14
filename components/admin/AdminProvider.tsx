"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/console/IconSprite";
import { getAdminContext, type AdminContext } from "@/src/api/admin";
import { YDeckApiError } from "@/src/api/client";

type AdminState =
  | { status: "loading" }
  | { status: "denied" }
  | { status: "unavailable" }
  | { status: "error"; message: string }
  | { status: "ready"; context: AdminContext };

const AdminContextValue = createContext<AdminContext | null>(null);

/** The signed-in admin's role and permissions. Only inside AdminGate. */
export function useAdmin(): AdminContext {
  const value = useContext(AdminContextValue);
  if (!value) throw new Error("useAdmin is used outside AdminGate");
  return value;
}

export function adminCan(context: AdminContext, permission: string): boolean {
  return context.permissions.includes(permission);
}

/**
 * Loads the admin context once and shows the panel only to admins. The server
 * refuses every admin route to anyone else, so this only spares a non-admin a
 * page of errors.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    getAdminContext()
      .then((context) => { if (active) setState({ status: "ready", context }); })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof YDeckApiError && error.status === 403) setState({ status: "denied" });
        else if (error instanceof YDeckApiError && error.status === 404) setState({ status: "unavailable" });
        else setState({ status: "error", message: error instanceof Error ? error.message : "Something went wrong" });
      });
    return () => { active = false; };
  }, []);

  if (state.status === "loading") {
    return <div className="card"><div className="card-b muted">Loading admin…</div></div>;
  }
  if (state.status !== "ready") {
    const copy = {
      denied: ["This page is for YDeck admins", "Your account isn't an admin. Ask a super admin if you need access."],
      unavailable: ["Admin isn't on this server yet", "The cloud server serving this site doesn't have the admin panel routes yet."],
      error: ["Admin couldn't load", state.status === "error" ? state.message : ""],
    }[state.status];
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-mark"><Icon name="i-info" /></div>
          <b>{copy[0]}</b>
          <p>{copy[1]}</p>
          <Link className="btn" href="/workspace">Go to your workspace</Link>
        </div>
      </div>
    );
  }
  return (
    <AdminContextValue.Provider value={state.context}>
      <AdminTabs context={state.context} />
      {children}
    </AdminContextValue.Provider>
  );
}

const TABS = [
  { href: "/admin", label: "Growth", permission: "usage.read" },
  { href: "/admin/users", label: "Users", permission: "users.read" },
];

function AdminTabs({ context }: { context: AdminContext }) {
  const pathname = usePathname();
  const tabs = TABS.filter((tab) => adminCan(context, tab.permission));
  return (
    <>
      <div className="page-h">
        <div>
          <h1>YDeck admin</h1>
          <p>Signed in as {context.user?.email ?? "an admin"} · {context.adminRole.replace("_", " ")}</p>
        </div>
      </div>
      <nav className="tabs" aria-label="Admin sections">
        {tabs.map((tab) => (
          <Link key={tab.href} href={tab.href} aria-current={pathname === tab.href ? "page" : undefined}>{tab.label}</Link>
        ))}
      </nav>
    </>
  );
}

/** Shown in place of a section the admin's role can't open. */
export function AdminNoAccess({ what }: { what: string }) {
  return <div className="card"><div className="card-b muted">Your admin role can't see {what}.</div></div>;
}
