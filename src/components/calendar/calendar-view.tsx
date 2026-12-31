"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Users,
  Wallet,
} from "lucide-react";
import type { CalendarTransactionRow } from "@/app/(dashboard)/calendar/page";
import {
  cn,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
} from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
} from "@/components/ui/primitives";
import { CategoryIcon } from "@/components/category-icon";

export interface CalendarUserOption {
  id: string;
  label: string;
  currency: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarView({
  monthKey,
  monthLabel,
  selectedDate: initialSelectedDate,
  todayStr,
  currency,
  transactions,
  isSuperAdmin,
  selectedUser,
  userOptions,
  errorMessage,
}: {
  monthKey: string;
  monthLabel: string;
  monthStart: string;
  monthEnd: string;
  selectedDate: string;
  todayStr: string;
  currency: string;
  transactions: CalendarTransactionRow[];
  isSuperAdmin: boolean;
  selectedUser: string;
  userOptions: CalendarUserOption[];
  errorMessage: string | null;
}) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(initialSelectedDate);
  const [detailScope, setDetailScope] = useState<"day" | "month">("day");

  const monthBase = useMemo(() => parseISO(`${monthKey}-01`), [monthKey]);
  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthBase), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(monthBase), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [monthBase]);

  // Group transactions by YYYY-MM-DD
  const byDate = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; rows: CalendarTransactionRow[] }
    >();
    for (const tx of transactions) {
      const bucket = map.get(tx.transaction_date) ?? {
        income: 0,
        expense: 0,
        rows: [],
      };
      const amt = Number(tx.amount);
      if (tx.type === "income") bucket.income += amt;
      else bucket.expense += amt;
      bucket.rows.push(tx);
      map.set(tx.transaction_date, bucket);
    }
    return map;
  }, [transactions]);

  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      const amt = Number(tx.amount);
      if (tx.type === "income") income += amt;
      else expense += amt;
    }
    return {
      income,
      expense,
      net: income - expense,
      activeDays: byDate.size,
    };
  }, [transactions, byDate]);

  const navigate = (nextMonth: string, nextUser = selectedUser, nextDate?: string) => {
    const params = new URLSearchParams();
    params.set("month", nextMonth);
    if (nextDate) params.set("date", nextDate);
    if (isSuperAdmin && nextUser) params.set("user", nextUser);
    router.push(`/calendar?${params.toString()}`);
  };

  const handleShiftMonth = (delta: number) => {
    const target = delta > 0 ? addMonths(monthBase, 1) : subMonths(monthBase, 1);
    const nextKey = format(target, "yyyy-MM");
    const nextDate = todayStr.startsWith(nextKey) ? todayStr : `${nextKey}-01`;
    setSelectedDate(nextDate);
    navigate(nextKey, selectedUser, nextDate);
  };

  const handleToday = () => {
    const thisMonth = todayStr.slice(0, 7);
    setSelectedDate(todayStr);
    setDetailScope("day");
    navigate(thisMonth, selectedUser, todayStr);
  };

  const dayBucket = byDate.get(selectedDate) ?? {
    income: 0,
    expense: 0,
    rows: [],
  };

  const activeRows =
    detailScope === "day" ? dayBucket.rows : transactions;

  const groupedMonthDates = useMemo(() => {
    return Array.from(byDate.entries()).sort((a, b) =>
      b[0].localeCompare(a[0])
    );
  }, [byDate]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tap any date to inspect income, expenses, and transactions for{" "}
            {monthLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && userOptions.length > 0 && (
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground shrink-0" />
              <Select
                aria-label="Filter calendar by user"
                value={selectedUser}
                onChange={(e) => navigate(monthKey, e.target.value, selectedDate)}
                className="w-auto min-w-[12rem]"
              >
                <option value="all">All users</option>
                {userOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <Button variant="outline" size="sm" onClick={handleToday}>
            Today
          </Button>

          <div className="inline-flex items-center rounded-xl border border-border bg-card p-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => handleShiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[7.5rem] px-2 text-center text-xs font-bold text-foreground">
              {monthLabel}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => handleShiftMonth(1)}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-expense/25 bg-expense-soft px-4 py-3 text-sm font-medium text-expense">
          Failed to load calendar data: {errorMessage}
        </div>
      )}

      {/* Monthly KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Month Income
            </span>
            <ArrowUpRight className="h-4 w-4 text-income" />
          </div>
          <p className="mt-2 truncate text-lg font-extrabold text-income tabular-nums">
            {formatCurrency(monthTotals.income, currency)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Month Expense
            </span>
            <ArrowDownRight className="h-4 w-4 text-expense" />
          </div>
          <p className="mt-2 truncate text-lg font-extrabold text-expense tabular-nums">
            {formatCurrency(monthTotals.expense, currency)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Net Cashflow
            </span>
            <Wallet className="h-4 w-4 text-primary" />
          </div>
          <p
            className={cn(
              "mt-2 truncate text-lg font-extrabold tabular-nums",
              monthTotals.net >= 0 ? "text-foreground" : "text-expense"
            )}
          >
            {monthTotals.net >= 0 ? "+" : ""}
            {formatCurrency(monthTotals.net, currency)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Active Days
            </span>
            <CalendarIcon className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-lg font-extrabold text-foreground tabular-nums">
            {monthTotals.activeDays}{" "}
            <span className="text-xs font-medium text-muted-foreground">
              ({transactions.length} tx)
            </span>
          </p>
        </Card>
      </div>

      {/* Main Grid: Calendar + Details panel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Calendar Card */}
        <Card className="min-w-0 p-3.5 sm:p-5 xl:col-span-7">
          <div className="grid grid-cols-7 gap-1 pb-2 text-center">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarDays.map((day) => {
              const dateKey = format(day, "yyyy-MM-dd");
              const inMonth = isSameMonth(day, monthBase);
              const isToday = dateKey === todayStr;
              const isSelected = dateKey === selectedDate;
              const info = byDate.get(dateKey);

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => {
                    if (!inMonth) {
                      const targetMonth = dateKey.slice(0, 7);
                      setSelectedDate(dateKey);
                      setDetailScope("day");
                      navigate(targetMonth, selectedUser, dateKey);
                      return;
                    }
                    setSelectedDate(dateKey);
                    setDetailScope("day");
                  }}
                  className={cn(
                    "relative flex min-h-[3.5rem] flex-col items-start justify-between rounded-xl border p-1.5 text-left transition cursor-pointer sm:min-h-[4.75rem] sm:p-2",
                    isSelected
                      ? "border-primary bg-primary-soft ring-1 ring-primary"
                      : isToday
                        ? "border-primary/40 bg-card hover:bg-muted/70"
                        : inMonth
                          ? "border-border bg-card hover:border-border-strong hover:bg-muted/50"
                          : "border-transparent bg-muted/30 opacity-45 hover:opacity-75"
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums",
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : isToday
                          ? "bg-primary-soft text-primary-soft-fg font-bold"
                          : "text-foreground"
                    )}
                  >
                    {format(day, "d")}
                  </span>

                  {info && (
                    <div className="w-full space-y-0.5">
                      {/* Colored dots on compact mobile cells */}
                      <div className="flex items-center gap-1 sm:hidden">
                        {info.income > 0 && (
                          <span className="h-1.5 w-1.5 rounded-full bg-income" />
                        )}
                        {info.expense > 0 && (
                          <span className="h-1.5 w-1.5 rounded-full bg-expense" />
                        )}
                      </div>

                      {/* Compact totals on sm+ screens */}
                      <div className="hidden sm:block space-y-0.5 text-[0.625rem] font-bold leading-tight tabular-nums">
                        {info.income > 0 && (
                          <p className="truncate text-income">
                            +{formatCompactCurrency(info.income, currency)}
                          </p>
                        )}
                        {info.expense > 0 && (
                          <p className="truncate text-expense">
                            -{formatCompactCurrency(info.expense, currency)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Details Panel */}
        <Card className="min-w-0 p-4 sm:p-5 xl:col-span-5 flex flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                {detailScope === "day"
                  ? formatDate(selectedDate)
                  : `${monthLabel} Summary`}
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeRows.length}{" "}
                {activeRows.length === 1 ? "transaction" : "transactions"}
                {isSuperAdmin && selectedUser === "all" ? " · All users" : ""}
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-border bg-muted p-0.5">
              {(["day", "month"] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => setDetailScope(scope)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition cursor-pointer",
                    detailScope === scope
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {scope}
                </button>
              ))}
            </div>
          </div>

          {detailScope === "day" && (
            <div className="mb-4 grid grid-cols-2 gap-2.5 rounded-xl border border-border bg-muted/40 p-3">
              <div>
                <p className="text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Day Income
                </p>
                <p className="mt-0.5 text-sm font-bold text-income tabular-nums">
                  +{formatCurrency(dayBucket.income, currency)}
                </p>
              </div>
              <div>
                <p className="text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Day Expense
                </p>
                <p className="mt-0.5 text-sm font-bold text-expense tabular-nums">
                  -{formatCurrency(dayBucket.expense, currency)}
                </p>
              </div>
            </div>
          )}

          {activeRows.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="h-5 w-5" />}
              title={
                detailScope === "day"
                  ? "No transactions on this date"
                  : "No transactions this month"
              }
              description="Select another highlighted day or switch months to inspect activity."
            />
          ) : detailScope === "day" ? (
            <div className="divide-y divide-border overflow-y-auto max-h-[26rem] pr-1">
              {dayBucket.rows.map((tx) => (
                <TransactionRowItem
                  key={tx.id}
                  tx={tx}
                  currency={currency}
                  showOwner={isSuperAdmin && selectedUser === "all"}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-4 overflow-y-auto max-h-[29rem] pr-1">
              {groupedMonthDates.map(([dateKey, bucket]) => (
                <div key={dateKey} className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(dateKey);
                      setDetailScope("day");
                    }}
                    className="flex w-full items-center justify-between rounded-lg bg-muted/60 px-2.5 py-1.5 text-left text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                  >
                    <span>{formatDate(dateKey)}</span>
                    <span className="tabular-nums text-[0.6875rem]">
                      {bucket.income > 0 && (
                        <span className="mr-2 text-income">
                          +{formatCompactCurrency(bucket.income, currency)}
                        </span>
                      )}
                      {bucket.expense > 0 && (
                        <span className="text-expense">
                          -{formatCompactCurrency(bucket.expense, currency)}
                        </span>
                      )}
                    </span>
                  </button>
                  <div className="divide-y divide-border">
                    {bucket.rows.map((tx) => (
                      <TransactionRowItem
                        key={tx.id}
                        tx={tx}
                        currency={currency}
                        showOwner={isSuperAdmin && selectedUser === "all"}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function TransactionRowItem({
  tx,
  currency,
  showOwner,
}: {
  tx: CalendarTransactionRow;
  currency: string;
  showOwner: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ backgroundColor: tx.categories?.color ?? "#6b756e" }}
        >
          <CategoryIcon
            name={tx.categories?.icon ?? "tag"}
            className="h-4 w-4"
          />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {tx.description || tx.categories?.name || "Untitled"}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">
              {tx.categories?.name ?? "Uncategorized"} &middot;{" "}
              {tx.accounts?.name ?? "Account"}
            </span>
            {showOwner && tx.owner_name && (
              <Badge variant="primary" className="px-1.5 py-0 text-[0.625rem]">
                {tx.owner_name}
              </Badge>
            )}
          </div>
        </div>
      </div>
      <p
        className={cn(
          "shrink-0 text-sm font-bold tabular-nums",
          tx.type === "income" ? "text-income" : "text-foreground"
        )}
      >
        {tx.type === "income" ? "+" : "-"}
        {formatCurrency(Number(tx.amount), currency)}
      </p>
    </div>
  );
}
