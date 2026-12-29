import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
import { isUuid, sanitizeSearchQuery } from "@/lib/supabase/security";
import type { TransactionWithRelations } from "@/lib/types";
import { TransactionsView } from "@/components/transactions/transactions-view";

export const metadata: Metadata = {
  title: "Transactions",
};

const PAGE_SIZE = 15;

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    type?: string;
    category?: string;
    account?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const type =
    params.type === "income" || params.type === "expense" ? params.type : "";
  const category = params.category && isUuid(params.category) ? params.category : "";
  const account = params.account && isUuid(params.account) ? params.account : "";
  const from = params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from) ? params.from : "";
  const to = params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to) ? params.to : "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  const { supabase, user, profile, accounts, categories } =
    await getCurrentUserContext();

  let query = supabase
    .from("transactions")
    .select(
      "*, accounts(id, name, type), categories(id, name, color, icon, type)",
      { count: "exact" }
    )
    .eq("user_id", user.id)
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (type) query = query.eq("type", type);
  if (category) query = query.eq("category_id", category);
  if (account) query = query.eq("account_id", account);
  if (from) query = query.gte("transaction_date", from);
  if (to) query = query.lte("transaction_date", to);
  const safeQ = sanitizeSearchQuery(q);
  if (safeQ) query = query.ilike("description", `%${safeQ}%`);

  const offset = (page - 1) * PAGE_SIZE;
  const { data, count } = await query.range(offset, offset + PAGE_SIZE - 1);

  return (
    <TransactionsView
      transactions={(data ?? []) as unknown as TransactionWithRelations[]}
      totalCount={count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      accounts={accounts}
      categories={categories}
      currency={profile.currency}
      initialFilters={{ q, type, category, account, from, to }}
    />
  );
}
