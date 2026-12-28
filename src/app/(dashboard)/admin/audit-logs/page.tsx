import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/data";
import type { AuditLog } from "@/lib/types";
import { AuditLogsView } from "@/components/admin/audit-logs-view";

export const metadata: Metadata = {
  title: "Audit Logs",
};

const PAGE_SIZE = 25;
const VALID_ACTIONS = new Set(["INSERT", "UPDATE", "DELETE"]);
const VALID_ENTITIES = new Set([
  "profiles",
  "accounts",
  "categories",
  "transactions",
  "budgets",
  "recurring_transactions",
  "transfers",
]);

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    action?: string;
    entity?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const action = params.action && VALID_ACTIONS.has(params.action) ? params.action : "";
  const entity = params.entity && VALID_ENTITIES.has(params.entity) ? params.entity : "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  const { supabase } = await requireSuperAdmin();

  const offset = (page - 1) * PAGE_SIZE;

  let listQuery = supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (action) listQuery = listQuery.eq("action", action);
  if (entity) listQuery = listQuery.eq("entity_type", entity);
  if (q) {
    // Strip characters with special meaning in PostgREST `.or()` filter syntax
    const safeQ = q.replace(/[,()*]/g, " ").trim();
    if (safeQ) {
      listQuery = listQuery.or(
        `summary.ilike.%${safeQ}%,actor_email.ilike.%${safeQ}%`
      );
    }
  }

  const [listRes, totalRes, insertRes, updateRes, deleteRes] =
    await Promise.all([
      listQuery.range(offset, offset + PAGE_SIZE - 1),
      supabase.from("audit_logs").select("id", { count: "exact", head: true }),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("action", "INSERT"),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("action", "UPDATE"),
      supabase
        .from("audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("action", "DELETE"),
    ]);

  return (
    <AuditLogsView
      logs={(listRes.data ?? []) as AuditLog[]}
      totalMatching={listRes.count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      errorMessage={listRes.error?.message ?? null}
      counts={{
        total: totalRes.count ?? 0,
        inserts: insertRes.count ?? 0,
        updates: updateRes.count ?? 0,
        deletes: deleteRes.count ?? 0,
      }}
      initialFilters={{ q, action, entity }}
    />
  );
}
