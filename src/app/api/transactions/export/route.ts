import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { escapeCsvCell } from "@/lib/utils";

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
  if (q) {
    query = query.ilike("description", `%${q}%`);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const header = includeAllUsers
    ? ["User ID", "Date", "Type", "Category", "Account", "Amount", "Description"]
    : ["Date", "Type", "Category", "Account", "Amount", "Description"];

  const rows = (data ?? []).map((row) => {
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
    ? `all-users-expenses-${new Date().toISOString().slice(0, 10)}.csv`
    : `expenses-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
