import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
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

  const [profilesRes, accountsRes, transactionsRes, budgetsRes] =
    await Promise.all([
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
      supabase
        .from("budgets")
        .select("id, user_id, category_id, month, amount_limit"),
    ]);

  const error =
    profilesRes.error ||
    accountsRes.error ||
    transactionsRes.error ||
    budgetsRes.error;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      counts: {
        users: profilesRes.data?.length ?? 0,
        accounts: accountsRes.data?.length ?? 0,
        transactions: transactionsRes.data?.length ?? 0,
        budgets: budgetsRes.data?.length ?? 0,
      },
      profiles: profilesRes.data ?? [],
      accounts: accountsRes.data ?? [],
      transactions: transactionsRes.data ?? [],
      budgets: budgetsRes.data ?? [],
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
