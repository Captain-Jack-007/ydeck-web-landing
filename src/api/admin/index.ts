import { apiRequest } from "@/src/api/client";

/**
 * The platform admin API on the cloud server. It is not a workspace API: the
 * server allows it only for people with an admin record, and checks each
 * permission on every request. What the panel shows is shaped by the context,
 * never trusted as the gate.
 */

export type AdminContext = {
  user: { id: string; email?: string; displayName?: string | null } | null;
  adminRole: "super_admin" | "admin" | "support" | "analyst";
  permissions: string[];
};

export const GROWTH_METRICS = ["visits", "signups", "verified", "salesAgentAdded", "firstChannel", "firstReply"] as const;
export type GrowthMetric = (typeof GROWTH_METRICS)[number];
export type GrowthPoint = { bucket: string } & Record<GrowthMetric, number>;
export type GrowthDays = 7 | 30 | 90 | 180;

export type GrowthSummary = {
  range: { days: number; bucket: "day" | "week"; from: string; to: string };
  series: GrowthPoint[];
  totals: Record<GrowthMetric, number>;
  topPages: Array<{ path: string; visits: number }>;
  topSources: Array<{ source: string; visits: number }>;
  allTimeUsers: number;
};

export type AdminUserRow = {
  id: string;
  email?: string;
  displayName?: string | null;
  status?: string;
  emailVerifiedAt?: string | null;
  createdAt?: string;
  workspaceCount: number;
};

export type AdminPage<T> = { items: T[]; page: number; limit: number; total: number; totalPages: number };

export type AdminUserDetail = {
  user: AdminUserRow & { lastAuthenticatedAt?: string | null };
  sessions: Array<{ status: string; count: number; lastUsedAt?: string | null }>;
  workspaces: Array<{ id: string; name?: string; status?: string; role?: string; membershipStatus?: string }>;
  usage: Record<string, number>;
};

export function getAdminContext() {
  return apiRequest<AdminContext>("/api/v1/admin/context");
}

export function getGrowthSummary(days: GrowthDays) {
  return apiRequest<GrowthSummary>(`/api/v1/admin/growth?days=${days}`);
}

export function listAdminUsers(input: { page?: number; search?: string; status?: string }) {
  const params = new URLSearchParams({ page: String(input.page ?? 1), limit: "25" });
  if (input.search?.trim()) params.set("search", input.search.trim());
  if (input.status) params.set("status", input.status);
  return apiRequest<AdminPage<AdminUserRow>>(`/api/v1/admin/users?${params.toString()}`);
}

export function getAdminUser(userId: string) {
  return apiRequest<AdminUserDetail>(`/api/v1/admin/users/${encodeURIComponent(userId)}`);
}

export function setAdminUserStatus(userId: string, status: "active" | "suspended", reason: string) {
  return apiRequest<{ user: AdminUserRow; sessionsRevoked: number }>(`/api/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: { status, reason },
  });
}
