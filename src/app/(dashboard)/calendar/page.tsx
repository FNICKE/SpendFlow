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

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_SIZE = 1000;
const MAX_ROWS = 5000;

function isValidDateStr(value: string | undefined): value is string {
  if (!value || !DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string;
    date?: string;
    from?: string;
    to?: string;
    user?: string;
  }>;
}) {
  const params = await searchParams;
  const { supabase, user, profile } = await getCurrentUserContext();
  const isSuperAdmin = profile.role === "super_admin";

  const todayStr = getLocalTodayString();
  const baseMonth = getMonthRange(params.month);

  let rangeFrom = isValidDateStr(params.from) ? params.from : baseMonth.monthStart;
  let rangeTo = isValidDateStr(params.to) ? params.to : baseMonth.monthEnd;
  if (rangeFrom > rangeTo) {
    const tmp = rangeFrom;
    rangeFrom = rangeTo;
    rangeTo = tmp;
  }

  // Month grid focuses on explicit ?month=, otherwise the end of the selected range
  const focusMonthKey =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : rangeTo.slice(0, 7);
  const { monthKey, monthStart, monthEnd, label } = getMonthRange(focusMonthKey);

  const defaultSelected = isValidDateStr(params.date)
    ? params.date
    : todayStr >= rangeFrom && todayStr <= rangeTo
      ? todayStr
      : rangeTo;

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

  const isCustomRange =
    rangeFrom !== monthStart || rangeTo !== monthEnd;

  // Paginate up to 5,000 rows so full-year ranges never truncate silently at 1,000
  const allRows: TransactionWithRelations[] = [];
  let fetchError: string | null = null;
  let truncated = false;

  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    let txQuery = supabase
      .from("transactions")
      .select(
        "*, accounts(id, name, type), categories(id, name, color, icon, type)"
      )
      .gte("transaction_date", rangeFrom)
      .lte("transaction_date", rangeTo)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (selectedUserParam !== "all") {
      txQuery = txQuery.eq("user_id", selectedUserParam);
    }

    const { data, error } = await txQuery;
    if (error) {
      fetchError = error.message;
      break;
    }

    const batch = (data ?? []) as unknown as TransactionWithRelations[];
    allRows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    if (offset + PAGE_SIZE >= MAX_ROWS) {
      truncated = true;
    }
  }

  const profilesRes = isSuperAdmin
    ? await supabase
        .from("profiles")
        .select("id, full_name, email, currency")
        .order("full_name", { ascending: true })
    : { data: null };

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

  const transactions: CalendarTransactionRow[] = allRows.map((tx) => {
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
      rangeFrom={rangeFrom}
      rangeTo={rangeTo}
      isCustomRange={isCustomRange}
      truncated={truncated}
      selectedDate={defaultSelected}
      todayStr={todayStr}
      currency={displayCurrency}
      transactions={transactions}
      isSuperAdmin={isSuperAdmin}
      selectedUser={selectedUserParam}
      userOptions={userOptions}
      errorMessage={fetchError}
    />
  );
}
