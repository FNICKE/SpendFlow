"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addMonths,
  eachDayOfInterval,
  eachMonthOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths,
} from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Users,
  Wallet,
  X,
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
  Input,
  Select,
} from "@/components/ui/primitives";
import { CategoryIcon } from "@/components/category-icon";

export interface CalendarUserOption {
  id: string;
  label: string;
  currency: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatRangeLabel(from: string, to: string): string {
  try {
    const f = parseISO(from);
    const t = parseISO(to);
    if (
      from.slice(0, 7) === to.slice(0, 7) &&
      format(startOfMonth(f), "yyyy-MM-dd") === from &&
      format(endOfMonth(t), "yyyy-MM-dd") === to
    ) {
      return format(f, "MMMM yyyy");
    }
    return `${format(f, "dd-MM-yyyy")} to ${format(t, "dd-MM-yyyy")}`;
  } catch {
    return `${from} to ${to}`;
  }
}

export function CalendarView({
  monthKey,
  monthLabel,
  rangeFrom,
  rangeTo,
  isCustomRange,
  truncated,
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
  rangeFrom: string;
  rangeTo: string;
  isCustomRange: boolean;
  truncated: boolean;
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
  const [detailScope, setDetailScope] = useState<"day" | "range">(
    isCustomRange ? "range" : "day"
  );

  // Date-range & Month/Year picker popup state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(rangeFrom);
  const [draftTo, setDraftTo] = useState(rangeTo);
  const [draftPickStep, setDraftPickStep] = useState<"start" | "end">("start");
  const [pickerMonthKey, setPickerMonthKey] = useState(monthKey);

  const todayDate = useMemo(() => parseISO(todayStr), [todayStr]);
  const monthBase = useMemo(() => parseISO(`${monthKey}-01`), [monthKey]);
  const pickerMonthBase = useMemo(
    () => parseISO(`${pickerMonthKey}-01`),
    [pickerMonthKey]
  );

  const yearOptions = useMemo(() => {
    const currentYear = todayDate.getFullYear();
    const list: number[] = [];
    for (let y = currentYear - 8; y <= currentYear + 2; y += 1) {
      list.push(y);
    }
    return list;
  }, [todayDate]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthBase), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(monthBase), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [monthBase]);

  const pickerDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(pickerMonthBase), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(pickerMonthBase), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [pickerMonthBase]);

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

  // Monthly breakdown strip across the selected range
  const monthBreakdown = useMemo(() => {
    const fromD = startOfMonth(parseISO(rangeFrom));
    const toD = startOfMonth(parseISO(rangeTo));
    const months =
      fromD <= toD ? eachMonthOfInterval({ start: fromD, end: toD }) : [monthBase];
    const totals = new Map<
      string,
      { income: number; expense: number; count: number }
    >();
    for (const tx of transactions) {
      const k = tx.transaction_date.slice(0, 7);
      const b = totals.get(k) ?? { income: 0, expense: 0, count: 0 };
      const amt = Number(tx.amount);
      if (tx.type === "income") b.income += amt;
      else b.expense += amt;
      b.count += 1;
      totals.set(k, b);
    }
    return months.map((m) => {
      const key = format(m, "yyyy-MM");
      const b = totals.get(key) ?? { income: 0, expense: 0, count: 0 };
      return { key, label: format(m, "MMM yyyy"), ...b };
    });
  }, [rangeFrom, rangeTo, transactions, monthBase]);

  const rangeTotals = useMemo(() => {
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

  const pushRoute = (opts: {
    from: string;
    to: string;
    month?: string;
    date?: string;
    user?: string;
  }) => {
    const params = new URLSearchParams();
    params.set("from", opts.from);
    params.set("to", opts.to);
    if (opts.month) params.set("month", opts.month);
    if (opts.date) params.set("date", opts.date);
    if (isSuperAdmin && (opts.user ?? selectedUser)) {
      params.set("user", opts.user ?? selectedUser);
    }
    router.push(`/calendar?${params.toString()}`);
  };

  const applySingleMonth = (targetMonthKey: string, nextDate?: string) => {
    const d = parseISO(`${targetMonthKey}-01`);
    const from = format(startOfMonth(d), "yyyy-MM-dd");
    const to = format(endOfMonth(d), "yyyy-MM-dd");
    const pickDate =
      nextDate ?? (todayStr.startsWith(targetMonthKey) ? todayStr : from);
    setSelectedDate(pickDate);
    setDetailScope("day");
    pushRoute({ from, to, month: targetMonthKey, date: pickDate });
  };

  const applyRange = (fromStr: string, toStr: string, nextMonth?: string) => {
    if (!fromStr || !toStr) return;
    const [from, to] = fromStr <= toStr ? [fromStr, toStr] : [toStr, fromStr];
    const focusMonth = nextMonth ?? to.slice(0, 7);
    const pickDate = todayStr >= from && todayStr <= to ? todayStr : to;
    setSelectedDate(pickDate);
    setDetailScope(from.slice(0, 7) === to.slice(0, 7) ? "day" : "range");
    setPickerOpen(false);
    pushRoute({ from, to, month: focusMonth, date: pickDate });
  };

  const openPicker = () => {
    setDraftFrom(rangeFrom);
    setDraftTo(rangeTo);
    setPickerMonthKey(monthKey);
    setDraftPickStep("start");
    setPickerOpen(true);
  };

  const applyPreset = (
    preset: "this_month" | "last_3m" | "last_6m" | "last_12m" | "this_year"
  ) => {
    const end = format(todayDate, "yyyy-MM-dd");
    let start = format(startOfMonth(todayDate), "yyyy-MM-dd");
    if (preset === "this_month") {
      applySingleMonth(todayStr.slice(0, 7), todayStr);
      setPickerOpen(false);
      return;
    }
    if (preset === "last_3m") {
      start = format(startOfMonth(subMonths(todayDate, 2)), "yyyy-MM-dd");
    } else if (preset === "last_6m") {
      start = format(startOfMonth(subMonths(todayDate, 5)), "yyyy-MM-dd");
    } else if (preset === "last_12m") {
      start = format(subMonths(todayDate, 12), "yyyy-MM-dd");
    } else if (preset === "this_year") {
      start = format(startOfYear(todayDate), "yyyy-MM-dd");
    }
    setDraftFrom(start);
    setDraftTo(end);
    applyRange(start, end, todayStr.slice(0, 7));
  };

  const handleShiftMonth = (delta: number) => {
    const target = delta > 0 ? addMonths(monthBase, 1) : subMonths(monthBase, 1);
    const nextKey = format(target, "yyyy-MM");
    if (isCustomRange) {
      // Keep the selected date range and just pan the calendar grid
      pushRoute({
        from: rangeFrom,
        to: rangeTo,
        month: nextKey,
        date: selectedDate,
      });
      return;
    }
    applySingleMonth(nextKey);
  };

  const handleJumpMonthYear = (newMonthIdx: number, newYear: number) => {
    const nextKey = `${newYear}-${String(newMonthIdx + 1).padStart(2, "0")}`;
    if (isCustomRange) {
      pushRoute({
        from: rangeFrom,
        to: rangeTo,
        month: nextKey,
        date: selectedDate,
      });
      return;
    }
    applySingleMonth(nextKey);
  };

  const handlePickerDayClick = (dateKey: string) => {
    if (draftPickStep === "start") {
      setDraftFrom(dateKey);
      setDraftTo(dateKey);
      setDraftPickStep("end");
    } else {
      if (dateKey < draftFrom) {
        setDraftTo(draftFrom);
        setDraftFrom(dateKey);
      } else {
        setDraftTo(dateKey);
      }
      setDraftPickStep("start");
    }
  };

  const dayBucket = byDate.get(selectedDate) ?? {
    income: 0,
    expense: 0,
    rows: [],
  };

  const activeRows = detailScope === "day" ? dayBucket.rows : transactions;
  const groupedRangeDates = useMemo(() => {
    return Array.from(byDate.entries()).sort((a, b) =>
      b[0].localeCompare(a[0])
    );
  }, [byDate]);

  const activeRangeLabel = formatRangeLabel(rangeFrom, rangeTo);
  const currentMonthIdx = monthBase.getMonth();
  const currentYearVal = monthBase.getFullYear();
  const pickerMonthIdx = pickerMonthBase.getMonth();
  const pickerYearVal = pickerMonthBase.getFullYear();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Calendar
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Showing{" "}
            <span className="font-semibold text-foreground">
              {activeRangeLabel}
            </span>
            . Open the calendar filter to pick any date, month, year, or range.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && userOptions.length > 0 && (
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground shrink-0" />
              <Select
                aria-label="Filter calendar by user"
                value={selectedUser}
                onChange={(e) =>
                  pushRoute({
                    from: rangeFrom,
                    to: rangeTo,
                    month: monthKey,
                    date: selectedDate,
                    user: e.target.value,
                  })
                }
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

          {/* Open Interactive Calendar Filter Popup */}
          <button
            type="button"
            onClick={openPicker}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-xs transition hover:border-primary/60 hover:bg-muted/50 cursor-pointer"
          >
            <Filter className="h-3.5 w-3.5 text-primary" />
            <span className="tabular-nums">{activeRangeLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => applySingleMonth(todayStr.slice(0, 7), todayStr)}
          >
            Today
          </Button>
        </div>
      </div>

      {/* Quick range preset pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "this_month" as const, label: "This Month" },
          { id: "last_3m" as const, label: "Last 3 Months" },
          { id: "last_6m" as const, label: "Last 6 Months" },
          { id: "last_12m" as const, label: "Last 12 Months" },
          { id: "this_year" as const, label: "This Year" },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary hover:bg-primary-soft hover:text-primary-soft-fg cursor-pointer"
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          onClick={openPicker}
          className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary-soft-fg transition hover:bg-primary hover:text-primary-foreground cursor-pointer"
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          Custom date range
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-expense/25 bg-expense-soft px-4 py-3 text-sm font-medium text-expense">
          Failed to load calendar data: {errorMessage}
        </div>
      )}

      {truncated && (
        <div className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-2.5 text-xs font-medium text-warning">
          Showing the latest 5,000 transactions in this range. Narrow your date
          filter to see older entries.
        </div>
      )}

      {/* Range KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Range Income
            </span>
            <ArrowUpRight className="h-4 w-4 text-income" />
          </div>
          <p className="mt-2 truncate text-lg font-extrabold text-income tabular-nums">
            {formatCurrency(rangeTotals.income, currency)}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Range Expense
            </span>
            <ArrowDownRight className="h-4 w-4 text-expense" />
          </div>
          <p className="mt-2 truncate text-lg font-extrabold text-expense tabular-nums">
            {formatCurrency(rangeTotals.expense, currency)}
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
              rangeTotals.net >= 0 ? "text-foreground" : "text-expense"
            )}
          >
            {rangeTotals.net >= 0 ? "+" : ""}
            {formatCurrency(rangeTotals.net, currency)}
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
            {rangeTotals.activeDays}{" "}
            <span className="text-xs font-medium text-muted-foreground">
              ({transactions.length} tx)
            </span>
          </p>
        </Card>
      </div>

      {/* Multi-month breakdown strip (visible whenever range spans > 1 month) */}
      {monthBreakdown.length > 1 && (
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">
              Months in range ({monthBreakdown.length})
            </h2>
            <span className="text-xs text-muted-foreground">
              Click a month to focus the calendar grid
            </span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {monthBreakdown.map((m) => {
              const isFocused = m.key === monthKey;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() =>
                    pushRoute({
                      from: rangeFrom,
                      to: rangeTo,
                      month: m.key,
                      date: selectedDate,
                    })
                  }
                  className={cn(
                    "min-w-[9.5rem] shrink-0 rounded-xl border p-3 text-left transition cursor-pointer",
                    isFocused
                      ? "border-primary bg-primary-soft ring-1 ring-primary"
                      : "border-border bg-card hover:border-border-strong hover:bg-muted/50"
                  )}
                >
                  <p className="text-xs font-bold text-foreground">{m.label}</p>
                  <div className="mt-1.5 space-y-0.5 text-[0.6875rem] font-semibold tabular-nums">
                    <p className="text-income">
                      +{formatCompactCurrency(m.income, currency)}
                    </p>
                    <p className="text-expense">
                      -{formatCompactCurrency(m.expense, currency)}
                    </p>
                  </div>
                  <p className="mt-1 text-[0.625rem] text-muted-foreground">
                    {m.count} {m.count === 1 ? "tx" : "txs"}
                  </p>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Main Grid: Calendar + Details panel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Calendar Card */}
        <Card className="min-w-0 p-3.5 sm:p-5 xl:col-span-7">
          {/* Month & Year Direct Jump Header */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Select
                aria-label="Select month"
                value={String(currentMonthIdx)}
                onChange={(e) =>
                  handleJumpMonthYear(Number(e.target.value), currentYearVal)
                }
                className="h-9 w-auto min-w-[7.5rem] py-1 text-xs font-semibold"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={String(idx)}>
                    {name}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Select year"
                value={String(currentYearVal)}
                onChange={(e) =>
                  handleJumpMonthYear(currentMonthIdx, Number(e.target.value))
                }
                className="h-9 w-auto min-w-[5.25rem] py-1 text-xs font-semibold"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </Select>
            </div>

            <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleShiftMonth(-1)}
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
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
              const inRange = dateKey >= rangeFrom && dateKey <= rangeTo;
              const isToday = dateKey === todayStr;
              const isSelected = dateKey === selectedDate;
              const info = byDate.get(dateKey);

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => {
                    if (!inRange) {
                      applySingleMonth(dateKey.slice(0, 7), dateKey);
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
                        : inMonth && inRange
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
                      <div className="flex items-center gap-1 sm:hidden">
                        {info.income > 0 && (
                          <span className="h-1.5 w-1.5 rounded-full bg-income" />
                        )}
                        {info.expense > 0 && (
                          <span className="h-1.5 w-1.5 rounded-full bg-expense" />
                        )}
                      </div>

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
                  : isCustomRange
                    ? activeRangeLabel
                    : `${monthLabel} Summary`}
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeRows.length}{" "}
                {activeRows.length === 1 ? "transaction" : "transactions"}
                {isSuperAdmin && selectedUser === "all" ? " · All users" : ""}
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-border bg-muted p-0.5">
              {(
                [
                  { id: "day", label: "Day" },
                  { id: "range", label: isCustomRange ? "Range" : "Month" },
                ] as const
              ).map((scope) => (
                <button
                  key={scope.id}
                  type="button"
                  onClick={() => setDetailScope(scope.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer",
                    detailScope === scope.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {scope.label}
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
                  : "No transactions in this range"
              }
              description="Open the calendar filter to choose another date range, month, or year."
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
              {groupedRangeDates.map(([dateKey, bucket]) => (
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

      {/* Interactive Date Range & Month/Year Popup Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-border bg-card p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-foreground">
                  Filter by Date Range, Month &amp; Year
                </h2>
                <p className="text-xs text-muted-foreground">
                  Pick exact dates (e.g., 01-06-2025 to 01-06-2026) or tap a
                  quick range.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Close calendar filter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: "this_month" as const, label: "This Month" },
                { id: "last_3m" as const, label: "Last 3 Months" },
                { id: "last_6m" as const, label: "Last 6 Months" },
                { id: "last_12m" as const, label: "Last 12 Months" },
                { id: "this_year" as const, label: "This Year" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className="rounded-lg border border-border bg-muted/50 px-2.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary hover:bg-primary-soft hover:text-primary-soft-fg cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Exact From / To Date Inputs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  From Date
                </label>
                <Input
                  type="date"
                  value={draftFrom}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftFrom(val);
                    if (val) setPickerMonthKey(val.slice(0, 7));
                  }}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  To Date
                </label>
                <Input
                  type="date"
                  value={draftTo}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftTo(val);
                    if (val) setPickerMonthKey(val.slice(0, 7));
                  }}
                />
              </div>
            </div>

            {/* Interactive Range Picker Calendar with Month/Year dropdowns */}
            <div className="rounded-xl border border-border bg-background/60 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Select
                    aria-label="Picker month"
                    value={String(pickerMonthIdx)}
                    onChange={(e) =>
                      setPickerMonthKey(
                        `${pickerYearVal}-${String(Number(e.target.value) + 1).padStart(2, "0")}`
                      )
                    }
                    className="h-8 w-auto min-w-[7rem] py-1 text-xs font-semibold"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={String(idx)}>
                        {name}
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Picker year"
                    value={String(pickerYearVal)}
                    onChange={(e) =>
                      setPickerMonthKey(
                        `${e.target.value}-${String(pickerMonthIdx + 1).padStart(2, "0")}`
                      )
                    }
                    className="h-8 w-auto min-w-[5rem] py-1 text-xs font-semibold"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={String(y)}>
                        {y}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() =>
                      setPickerMonthKey(
                        format(subMonths(pickerMonthBase, 1), "yyyy-MM")
                      )
                    }
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() =>
                      setPickerMonthKey(
                        format(addMonths(pickerMonthBase, 1), "yyyy-MM")
                      )
                    }
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <p className="text-[0.6875rem] font-medium text-muted-foreground">
                {draftPickStep === "start"
                  ? "Tap a start date on the calendar below:"
                  : "Now tap an end date to complete your range:"}
              </p>

              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((w) => (
                  <span
                    key={w}
                    className="text-[0.625rem] font-semibold uppercase text-muted-foreground"
                  >
                    {w}
                  </span>
                ))}
                {pickerDays.map((d) => {
                  const k = format(d, "yyyy-MM-dd");
                  const inM = isSameMonth(d, pickerMonthBase);
                  const isEdge = k === draftFrom || k === draftTo;
                  const inBetween =
                    draftFrom && draftTo && k > draftFrom && k < draftTo;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handlePickerDayClick(k)}
                      className={cn(
                        "h-8 rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer",
                        isEdge
                          ? "bg-primary text-primary-foreground"
                          : inBetween
                            ? "bg-primary-soft text-primary-soft-fg"
                            : inM
                              ? "text-foreground hover:bg-muted"
                              : "text-muted-foreground/45 hover:bg-muted/50"
                      )}
                    >
                      {format(d, "d")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                {draftFrom && draftTo
                  ? `${formatRangeLabel(draftFrom, draftTo)}`
                  : "Select dates"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPickerOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={!draftFrom || !draftTo}
                  onClick={() => applyRange(draftFrom, draftTo)}
                >
                  Apply filter
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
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
