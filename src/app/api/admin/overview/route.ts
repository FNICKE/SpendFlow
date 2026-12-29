import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireSuperAdminSession } from "@/lib/supabase/security";

export async function GET() {
  const supabase = await createClient();
  const auth = await requireSuperAdminSession(supabase);

  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [
    profilesRes,
    accountsRes,
    transactionsRes,
    txCountRes,
    budgetsCountRes,
    budgetsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, role, currency, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("accounts").select("id, user_id, name, type, opening_balance"),
    supabase
      .from("transactions")
      .select(
        "id, user_id, account_id, category_id, type, amount, transaction_date, description, receipt_path"
      )
      .order("transaction_date", { ascending: false })
      .limit(500),
    supabase.from("transactions").select("id", { count: "exact", head: true }),
    supabase.from("budgets").select("id", { count: "exact", head: true }),
    supabase
      .from("budgets")
      .select("id, user_id, category_id, month, amount_limit"),
  ]);

  const error =
    profilesRes.error ||
    accountsRes.error ||
    transactionsRes.error ||
    txCountRes.error ||
    budgetsCountRes.error ||
    budgetsRes.error;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const currencyByUser = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.currency || "INR"])
  );
  const totalsByCurrency: Record<string, { income: number; expense: number }> = {};
  for (const tx of transactionsRes.data ?? []) {
    const cur = currencyByUser.get(tx.user_id) ?? "INR";
    totalsByCurrency[cur] ??= { income: 0, expense: 0 };
    if (tx.type === "income") totalsByCurrency[cur].income += Number(tx.amount);
    else totalsByCurrency[cur].expense += Number(tx.amount);
  }

  return NextResponse.json(
    {
      counts: {
        users: profilesRes.data?.length ?? 0,
        accounts: accountsRes.data?.length ?? 0,
        transactions: txCountRes.count ?? transactionsRes.data?.length ?? 0,
        budgets: budgetsCountRes.count ?? budgetsRes.data?.length ?? 0,
      },
      totalsByCurrency,
      profiles: profilesRes.data ?? [],
      accounts: accountsRes.data ?? [],
      transactions: transactionsRes.data ?? [],
      budgets: budgetsRes.data ?? [],
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
