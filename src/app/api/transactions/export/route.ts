import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isUuid,
  requireAuthedSession,
  sanitizeSearchQuery,
} from "@/lib/supabase/security";
import { escapeCsvCell, getLocalTodayString } from "@/lib/utils";

export async function GET(request: Request) {
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);

  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const user = auth.user;

  const { searchParams } = new URL(request.url);
  const scopeAll = searchParams.get("scope") === "all";
  const q = searchParams.get("q")?.trim() || "";
  const type = searchParams.get("type");
  const category = searchParams.get("category");
  const account = searchParams.get("account");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  // Only super_admin is allowed to export across all users
  let includeAllUsers = false;
  if (scopeAll) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    includeAllUsers = true;
  }

  const safeQ = sanitizeSearchQuery(q);

  const buildQuery = () => {
    let query = supabase
      .from("transactions")
      .select(
        "user_id, transaction_date, type, amount, description, categories(name), accounts(name)"
      )
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (!includeAllUsers) {
      query = query.eq("user_id", user.id);
    }
    if (type === "income" || type === "expense") {
      query = query.eq("type", type);
    }
    if (category && isUuid(category)) {
      query = query.eq("category_id", category);
    }
    if (account && isUuid(account)) {
      query = query.eq("account_id", account);
    }
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
      query = query.gte("transaction_date", from);
    }
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      query = query.lte("transaction_date", to);
    }
    if (safeQ) {
      query = query.ilike("description", `%${safeQ}%`);
    }
    return query;
  };

  // Paginate in 1,000-row chunks to avoid Supabase's default row cap
  const PAGE_SIZE = 1000;
  const allRows: NonNullable<Awaited<ReturnType<typeof buildQuery>>["data"]> = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await buildQuery().range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data || data.length === 0) break;
    allRows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  const header = includeAllUsers
    ? ["User ID", "Date", "Type", "Category", "Account", "Amount", "Description"]
    : ["Date", "Type", "Category", "Account", "Amount", "Description"];

  const rows = allRows.map((row) => {
    const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    const acc = Array.isArray(row.accounts) ? row.accounts[0] : row.accounts;
    const base = [
      escapeCsvCell(row.transaction_date),
      escapeCsvCell(row.type),
      escapeCsvCell(cat?.name ?? "Uncategorized"),
      escapeCsvCell(acc?.name ?? ""),
      escapeCsvCell(Number(row.amount).toFixed(2)),
      escapeCsvCell(row.description ?? ""),
    ];
    return (includeAllUsers ? [escapeCsvCell(row.user_id), ...base] : base).join(",");
  });

  const csv = [header.join(","), ...rows].join("\r\n");
  const filename = includeAllUsers
    ? `all-users-expenses-${getLocalTodayString()}.csv`
    : `expenses-${getLocalTodayString()}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
