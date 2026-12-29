import type { Metadata } from "next";
import { VALID_AUDIT_ACTIONS, VALID_AUDIT_ENTITIES } from "@/lib/constants";
import { requireSuperAdmin } from "@/lib/data";
import { isUuid, sanitizeSearchQuery } from "@/lib/supabase/security";
import type { AuditLog } from "@/lib/types";
import {
  AuditLogsView,
  type AuditUserOption,
} from "@/components/admin/audit-logs-view";

export const metadata: Metadata = {
  title: "Audit Logs",
};

const PAGE_SIZE = 25;

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    action?: string;
    entity?: string;
    user?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const action =
    params.action && VALID_AUDIT_ACTIONS.has(params.action) ? params.action : "";
  const entity =
    params.entity && VALID_AUDIT_ENTITIES.has(params.entity) ? params.entity : "";
  const userFilter = params.user && isUuid(params.user) ? params.user : "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  const { supabase } = await requireSuperAdmin();

  const offset = (page - 1) * PAGE_SIZE;

  let listQuery = supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (action) listQuery = listQuery.eq("action", action);
  if (entity) listQuery = listQuery.eq("entity_type", entity);
  if (userFilter) {
    listQuery = listQuery.or(
      `target_user_id.eq.${userFilter},actor_id.eq.${userFilter}`
    );
  }
  if (q) {
    const safeQ = sanitizeSearchQuery(q);
    if (safeQ) {
      listQuery = listQuery.or(
        `summary.ilike.%${safeQ}%,actor_email.ilike.%${safeQ}%`
      );
    }
  }

  const [listRes, totalRes, authRes, updateRes, deleteRes, profilesRes] =
    await Promise.all([
      listQuery.range(offset, offset + PAGE_SIZE - 1),
      supabase.from("audit_logs").select("id", { count: "exact", head: true }),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .in("action", ["SIGN_UP", "SIGN_IN", "EMAIL_CONFIRMED", "PASSWORD_CHANGE", "AUTH_UPDATE"]),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("action", "UPDATE"),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("action", "DELETE"),
      supabase
        .from("profiles")
        .select("id, full_name, email")
        .order("created_at", { ascending: false }),
    ]);

  const users: AuditUserOption[] = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    label: p.full_name ? `${p.full_name} (${p.email ?? p.id.slice(0, 8)})` : (p.email ?? p.id),
  }));

  return (
    <AuditLogsView
      logs={(listRes.data ?? []) as AuditLog[]}
      totalMatching={listRes.count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      errorMessage={listRes.error?.message ?? null}
      counts={{
        total: totalRes.count ?? 0,
        authEvents: authRes.count ?? 0,
        updates: updateRes.count ?? 0,
        deletes: deleteRes.count ?? 0,
      }}
      users={users}
      initialFilters={{ q, action, entity, user: userFilter }}
    />
  );
}
