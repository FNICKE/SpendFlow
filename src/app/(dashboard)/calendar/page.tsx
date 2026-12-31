import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
import { isUuid } from "@/lib/supabase/security";
import type { TransactionWithRelations } from "@/lib/types";
import { getLocalTodayString, getMonthRange } from "@/lib/utils";
import {
  CalendarView,
  type CalendarUserOption,
} from "@/components/calendar/calendar-view";

export const metadata: Metadata = {
  title: "Calendar",
};

export interface CalendarTransactionRow extends TransactionWithRelations {
  owner_name?: string;
  owner_email?: string;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; date?: string; user?: string }>;
}) {
  const params = await searchParams;
  const { supabase, user, profile } = await getCurrentUserContext();
  const isSuperAdmin = profile.role === "super_admin";

  const { monthKey, monthStart, monthEnd, label } = getMonthRange(params.month);
  const todayStr = getLocalTodayString();
  const defaultSelected =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : todayStr.startsWith(monthKey)
        ? todayStr
        : monthStart;

  // Regular users are strictly locked to their own records.
  // Super admins may pick "all" or any specific user UUID.
  const requestedUser = params.user?.trim() ?? "";
  const selectedUserParam = isSuperAdmin
    ? requestedUser === "all"
      ? "all"
      : isUuid(requestedUser)
        ? requestedUser
        : user.id
    : user.id;

  let txQuery = supabase
    .from("transactions")
    .select(
      "*, accounts(id, name, type), categories(id, name, color, icon, type)"
    )
    .gte("transaction_date", monthStart)
    .lte("transaction_date", monthEnd)
    .order("transaction_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (selectedUserParam !== "all") {
    txQuery = txQuery.eq("user_id", selectedUserParam);
  }

  const [txRes, profilesRes] = await Promise.all([
    txQuery,
    isSuperAdmin
      ? supabase
          .from("profiles")
          .select("id, full_name, email, currency")
          .order("full_name", { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const userOptions: CalendarUserOption[] = isSuperAdmin
    ? (profilesRes.data ?? []).map((p) => ({
        id: p.id,
        label: p.full_name
          ? `${p.full_name}${p.email ? ` (${p.email})` : ""}`
          : (p.email ?? p.id.slice(0, 8)),
        currency: p.currency ?? "INR",
      }))
    : [];

  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p])
  );

  const transactions: CalendarTransactionRow[] = (
    (txRes.data ?? []) as unknown as TransactionWithRelations[]
  ).map((tx) => {
    if (!isSuperAdmin) return tx;
    const owner = profileMap.get(tx.user_id);
    return {
      ...tx,
      owner_name: owner?.full_name ?? owner?.email ?? "User",
      owner_email: owner?.email ?? undefined,
    };
  });

  const displayCurrency =
    isSuperAdmin && selectedUserParam !== "all"
      ? (profileMap.get(selectedUserParam)?.currency ?? profile.currency)
      : profile.currency;

  return (
    <CalendarView
      monthKey={monthKey}
      monthLabel={label}
      monthStart={monthStart}
      monthEnd={monthEnd}
      selectedDate={defaultSelected}
      todayStr={todayStr}
      currency={displayCurrency}
      transactions={transactions}
      isSuperAdmin={isSuperAdmin}
      selectedUser={selectedUserParam}
      userOptions={userOptions}
      errorMessage={txRes.error?.message ?? null}
    />
  );
}
