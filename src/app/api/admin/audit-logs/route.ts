import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isUuid,
  requireSuperAdminSession,
  sanitizeSearchQuery,
} from "@/lib/supabase/security";

const VALID_ACTIONS = new Set([
  "INSERT",
  "UPDATE",
  "DELETE",
  "SIGN_UP",
  "SIGN_IN",
  "EMAIL_CONFIRMED",
  "PASSWORD_CHANGE",
  "AUTH_UPDATE",
]);
const VALID_ENTITIES = new Set([
  "auth_users",
  "profiles",
  "accounts",
  "categories",
  "transactions",
  "budgets",
  "recurring_transactions",
  "transfers",
]);

export async function GET(request: Request) {
  const supabase = await createClient();
  const auth = await requireSuperAdminSession(supabase);

  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") ?? "";
  const entity = searchParams.get("entity") ?? "";
  const userId = searchParams.get("user") ?? "";
  const q = searchParams.get("q")?.trim() ?? "";
  const limitParam = Number.parseInt(searchParams.get("limit") ?? "100", 10);
  const limit = Number.isFinite(limitParam)
    ? Math.min(200, Math.max(1, limitParam))
    : 100;

  let query = supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (VALID_ACTIONS.has(action)) {
    query = query.eq("action", action);
  }
  if (VALID_ENTITIES.has(entity)) {
    query = query.eq("entity_type", entity);
  }
  if (userId && isUuid(userId)) {
    query = query.or(`target_user_id.eq.${userId},actor_id.eq.${userId}`);
  }
  const safeQ = sanitizeSearchQuery(q);
  if (safeQ) {
    query = query.or(`summary.ilike.%${safeQ}%,actor_email.ilike.%${safeQ}%`);
  }

  const { data, count, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { count: count ?? data?.length ?? 0, logs: data ?? [] },
    { headers: { "Cache-Control": "no-store" } }
  );
}
