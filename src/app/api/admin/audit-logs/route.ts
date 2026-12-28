import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (me?.role !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden: super admin access required" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") ?? "";
  const entity = searchParams.get("entity") ?? "";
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
  if (q) {
    const safeQ = q.replace(/[,()*]/g, " ").trim();
    if (safeQ) {
      query = query.or(`summary.ilike.%${safeQ}%,actor_email.ilike.%${safeQ}%`);
    }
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
