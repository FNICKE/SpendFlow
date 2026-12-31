import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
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
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Users,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getLocalTodayString,
  getMonthRange,
} from "@/lib/format";
import type { TransactionWithRelations } from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Badge,
  Button,
  Card,
  CenteredColumn,
  Divider,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  ModalSheet,
  SegmentedToggle,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_SIZE = 1000;
const MAX_ROWS = 5000;

function isValidDateStr(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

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

interface CalendarTx extends TransactionWithRelations {
  owner_name?: string;
}

interface UserOption {
  id: string;
  label: string;
  currency: string;
}

export default function CalendarScreen() {
  const { user, profile, isSuperAdmin, colors } = useAuth();
  const todayStr = getLocalTodayString();
  const todayDate = useMemo(() => parseISO(todayStr), [todayStr]);
  const initialRange = useMemo(
    () => getMonthRange(todayStr.slice(0, 7)),
    [todayStr]
  );

  const [rangeFrom, setRangeFrom] = useState(initialRange.monthStart);
  const [rangeTo, setRangeTo] = useState(initialRange.monthEnd);
  const [focusMonthKey, setFocusMonthKey] = useState(todayStr.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [detailScope, setDetailScope] = useState<"day" | "range">("day");
  const [selectedUser, setSelectedUser] = useState<string>(user?.id ?? "");
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);

  // Popup filter modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(initialRange.monthStart);
  const [draftTo, setDraftTo] = useState(initialRange.monthEnd);
  const [draftStep, setDraftStep] = useState<"start" | "end">("start");
  const [pickerMonthKey, setPickerMonthKey] = useState(todayStr.slice(0, 7));

  const [txs, setTxs] = useState<CalendarTx[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearOptions = useMemo(() => {
    const curr = todayDate.getFullYear();
    const arr: number[] = [];
    for (let y = curr - 8; y <= curr + 2; y += 1) arr.push(y);
    return arr;
  }, [todayDate]);

  const monthBase = useMemo(
    () => parseISO(`${focusMonthKey}-01`),
    [focusMonthKey]
  );
  const pickerMonthBase = useMemo(
    () => parseISO(`${pickerMonthKey}-01`),
    [pickerMonthKey]
  );
  const { monthStart: focusStart, monthEnd: focusEnd, label: focusLabel } =
    useMemo(() => getMonthRange(focusMonthKey), [focusMonthKey]);

  const isCustomRange = rangeFrom !== focusStart || rangeTo !== focusEnd;
  const activeRangeLabel = formatRangeLabel(rangeFrom, rangeTo);

  // Load user options only for super_admin
  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    void supabase
      .from("profiles")
      .select("id, full_name, email, currency")
      .order("full_name", { ascending: true })
      .then(({ data }) => {
        if (!active || !data) return;
        setUserOptions(
          data.map((p) => ({
            id: p.id,
            label: p.full_name || p.email || p.id.slice(0, 8),
            currency: p.currency ?? "INR",
          }))
        );
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  const loadCalendar = useCallback(async () => {
    if (!user) return;
    setError(null);
    setTruncated(false);
    const activeUserFilter = isSuperAdmin ? selectedUser || user.id : user.id;

    const allRows: TransactionWithRelations[] = [];
    let fetchError: string | null = null;
    let hitCap = false;

    for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
      let query = supabase
        .from("transactions")
        .select(
          "*, accounts(id, name, type), categories(id, name, color, icon, type)"
        )
        .gte("transaction_date", rangeFrom)
        .lte("transaction_date", rangeTo)
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (activeUserFilter !== "all") {
        query = query.eq("user_id", activeUserFilter);
      }

      const { data, error: qErr } = await query;
      if (qErr) {
        fetchError = qErr.message;
        break;
      }
      const batch = (data ?? []) as unknown as TransactionWithRelations[];
      allRows.push(...batch);
      if (batch.length < PAGE_SIZE) break;
      if (offset + PAGE_SIZE >= MAX_ROWS) {
        hitCap = true;
      }
    }

    if (fetchError) {
      setError(fetchError);
      setLoading(false);
      return;
    }

    const ownerById = new Map(userOptions.map((u) => [u.id, u.label]));
    const rows = allRows.map((tx) => ({
      ...tx,
      owner_name: isSuperAdmin ? ownerById.get(tx.user_id) ?? "User" : undefined,
    }));
    setTxs(rows);
    setTruncated(hitCap);
    setLoading(false);
  }, [user, isSuperAdmin, selectedUser, rangeFrom, rangeTo, userOptions]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCalendar();
    setRefreshing(false);
  };

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthBase), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(monthBase), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [monthBase]);

  const pickerDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(pickerMonthBase), {
      weekStartsOn: 0,
    });
    const end = endOfWeek(endOfMonth(pickerMonthBase), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [pickerMonthBase]);

  const byDate = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; rows: CalendarTx[] }
    >();
    for (const tx of txs) {
      const b = map.get(tx.transaction_date) ?? {
        income: 0,
        expense: 0,
        rows: [],
      };
      const amt = Number(tx.amount);
      if (tx.type === "income") b.income += amt;
      else b.expense += amt;
      b.rows.push(tx);
      map.set(tx.transaction_date, b);
    }
    return map;
  }, [txs]);

  const monthBreakdown = useMemo(() => {
    const f = startOfMonth(parseISO(rangeFrom));
    const t = startOfMonth(parseISO(rangeTo));
    const months =
      f <= t ? eachMonthOfInterval({ start: f, end: t }) : [monthBase];
    const totals = new Map<
      string,
      { income: number; expense: number; count: number }
    >();
    for (const tx of txs) {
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
      return { key, label: format(m, "MMM yy"), ...b };
    });
  }, [rangeFrom, rangeTo, txs, monthBase]);

  const rangeTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of txs) {
      const amt = Number(tx.amount);
      if (tx.type === "income") income += amt;
      else expense += amt;
    }
    return { income, expense, net: income - expense, activeDays: byDate.size };
  }, [txs, byDate]);

  const displayCurrency = useMemo(() => {
    if (isSuperAdmin && selectedUser && selectedUser !== "all") {
      return (
        userOptions.find((u) => u.id === selectedUser)?.currency ??
        profile?.currency ??
        "INR"
      );
    }
    return profile?.currency ?? "INR";
  }, [isSuperAdmin, selectedUser, userOptions, profile?.currency]);

  const applySingleMonth = (targetMonthKey: string, nextDate?: string) => {
    const r = getMonthRange(targetMonthKey);
    setRangeFrom(r.monthStart);
    setRangeTo(r.monthEnd);
    setFocusMonthKey(targetMonthKey);
    setSelectedDate(
      nextDate ?? (todayStr.startsWith(targetMonthKey) ? todayStr : r.monthStart)
    );
    setDetailScope("day");
  };

  const applyRange = (fromStr: string, toStr: string, focusKey?: string) => {
    const cleanFrom = fromStr.trim();
    const cleanTo = toStr.trim();
    if (!isValidDateStr(cleanFrom) || !isValidDateStr(cleanTo)) {
      setError("Enter valid dates in YYYY-MM-DD format.");
      return;
    }
    const [from, to] =
      cleanFrom <= cleanTo ? [cleanFrom, cleanTo] : [cleanTo, cleanFrom];
    setRangeFrom(from);
    setRangeTo(to);
    setFocusMonthKey(focusKey ?? to.slice(0, 7));
    setSelectedDate(todayStr >= from && todayStr <= to ? todayStr : to);
    setDetailScope(from.slice(0, 7) === to.slice(0, 7) ? "day" : "range");
    setPickerOpen(false);
    setError(null);
  };

  const applyPreset = (
    preset: "this_month" | "last_3m" | "last_6m" | "last_12m" | "this_year"
  ) => {
    if (preset === "this_month") {
      applySingleMonth(todayStr.slice(0, 7), todayStr);
      setPickerOpen(false);
      return;
    }
    const end = todayStr;
    let start = format(startOfMonth(todayDate), "yyyy-MM-dd");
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

  const openPicker = () => {
    setDraftFrom(rangeFrom);
    setDraftTo(rangeTo);
    setPickerMonthKey(focusMonthKey);
    setDraftStep("start");
    setPickerOpen(true);
  };

  const shiftFocusMonth = (delta: number) => {
    const next = format(
      delta > 0 ? addMonths(monthBase, 1) : subMonths(monthBase, 1),
      "yyyy-MM"
    );
    if (isCustomRange) {
      setFocusMonthKey(next);
    } else {
      applySingleMonth(next);
    }
  };

  const handlePickerDayPress = (dateKey: string) => {
    if (draftStep === "start") {
      setDraftFrom(dateKey);
      setDraftTo(dateKey);
      setDraftStep("end");
    } else {
      if (dateKey < draftFrom) {
        setDraftTo(draftFrom);
        setDraftFrom(dateKey);
      } else {
        setDraftTo(dateKey);
      }
      setDraftStep("start");
    }
  };

  const dayBucket = byDate.get(selectedDate) ?? {
    income: 0,
    expense: 0,
    rows: [],
  };
  const groupedDates = useMemo(
    () => Array.from(byDate.entries()).sort((a, b) => b[0].localeCompare(a[0])),
    [byDate]
  );

  const pickerMonthIdx = pickerMonthBase.getMonth();
  const pickerYearVal = pickerMonthBase.getFullYear();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading calendar..." />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      >
        <CenteredColumn style={{ gap: 14 }}>
          {/* Main Filter Trigger + Today */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              onPress={openPicker}
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: RADII.md,
                paddingHorizontal: 12,
                height: 44,
                opacity: pressed ? 0.78 : 1,
              })}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  flex: 1,
                }}
              >
                <Filter size={15} color={colors.primary} />
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 13,
                    color: colors.foreground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {activeRangeLabel}
                </Text>
              </View>
              <ChevronDown size={16} color={colors.subtleText} />
            </Pressable>

            <Button
              size="sm"
              variant="outline"
              title="Today"
              onPress={() => applySingleMonth(todayStr.slice(0, 7), todayStr)}
              style={{ height: 44 }}
            />
          </View>

          {/* Quick Range Presets */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {[
              { id: "this_month" as const, label: "This Month" },
              { id: "last_3m" as const, label: "Last 3 Months" },
              { id: "last_6m" as const, label: "Last 6 Months" },
              { id: "last_12m" as const, label: "Last 12 Months" },
              { id: "this_year" as const, label: "This Year" },
            ].map((p) => (
              <Pressable
                key={p.id}
                onPress={() => applyPreset(p.id)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: RADII.full,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 12,
                    color: colors.foreground,
                  }}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={openPicker}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: RADII.full,
                borderWidth: 1,
                borderColor: colors.primary,
                backgroundColor: colors.primarySoft,
              }}
            >
              <CalendarIcon size={13} color={colors.primarySoftFg} />
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 12,
                  color: colors.primarySoftFg,
                }}
              >
                Custom
              </Text>
            </Pressable>
          </ScrollView>

          {/* User picker (Super Admin only) */}
          {isSuperAdmin && userOptions.length > 0 ? (
            <View style={{ gap: 6 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <Users size={13} color={colors.subtleText} />
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11,
                    letterSpacing: 0.6,
                    textTransform: "uppercase",
                    color: colors.subtleText,
                  }}
                >
                  Filter by User
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                <Pressable
                  onPress={() => setSelectedUser("all")}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: RADII.full,
                    borderWidth: 1,
                    borderColor:
                      selectedUser === "all" ? colors.primary : colors.border,
                    backgroundColor:
                      selectedUser === "all" ? colors.primarySoft : colors.card,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color:
                        selectedUser === "all"
                          ? colors.primarySoftFg
                          : colors.foreground,
                    }}
                  >
                    All users
                  </Text>
                </Pressable>
                {userOptions.map((u) => {
                  const active = selectedUser === u.id;
                  return (
                    <Pressable
                      key={u.id}
                      onPress={() => setSelectedUser(u.id)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: RADII.full,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active
                          ? colors.primarySoft
                          : colors.card,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: FONT.semibold,
                          fontSize: 12,
                          color: active
                            ? colors.primarySoftFg
                            : colors.foreground,
                        }}
                      >
                        {u.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {error ? <ErrorBanner message={error} /> : null}
          {truncated ? (
            <ErrorBanner message="Showing the latest 5,000 transactions in this range. Narrow the dates to inspect older entries." />
          ) : null}

          {/* Range totals */}
          <Card padded={false} style={{ flexDirection: "row" }}>
            <View style={{ flex: 1, padding: 13, gap: 2 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 10,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color: colors.subtleText,
                }}
              >
                Income
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 14,
                  color: colors.income,
                  fontVariant: ["tabular-nums"],
                }}
              >
                +{formatCompactCurrency(rangeTotals.income, displayCurrency)}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: colors.border }} />
            <View style={{ flex: 1, padding: 13, gap: 2 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 10,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color: colors.subtleText,
                }}
              >
                Expense
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 14,
                  color: colors.expense,
                  fontVariant: ["tabular-nums"],
                }}
              >
                -{formatCompactCurrency(rangeTotals.expense, displayCurrency)}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: colors.border }} />
            <View style={{ flex: 1, padding: 13, gap: 2 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 10,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color: colors.subtleText,
                }}
              >
                Active Days
              </Text>
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 14,
                  color: colors.foreground,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {rangeTotals.activeDays} ({txs.length})
              </Text>
            </View>
          </Card>

          {/* Months-in-range horizontal strip when spanning > 1 month */}
          {monthBreakdown.length > 1 ? (
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 11,
                  letterSpacing: 0.6,
                  textTransform: "uppercase",
                  color: colors.subtleText,
                  paddingHorizontal: 2,
                }}
              >
                Months in Range ({monthBreakdown.length})
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {monthBreakdown.map((m) => {
                  const active = m.key === focusMonthKey;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setFocusMonthKey(m.key)}
                      style={{
                        minWidth: 116,
                        borderRadius: RADII.md,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active
                          ? colors.primarySoft
                          : colors.card,
                        padding: 11,
                        gap: 4,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: FONT.bold,
                          fontSize: 12.5,
                          color: active
                            ? colors.primarySoftFg
                            : colors.foreground,
                        }}
                      >
                        {m.label}
                      </Text>
                      <Text
                        style={{
                          fontFamily: FONT.semibold,
                          fontSize: 11,
                          color: colors.income,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        +{formatCompactCurrency(m.income, displayCurrency)}
                      </Text>
                      <Text
                        style={{
                          fontFamily: FONT.semibold,
                          fontSize: 11,
                          color: colors.expense,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        -{formatCompactCurrency(m.expense, displayCurrency)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Focused Month Calendar Grid with quick Month/Year popup trigger */}
          <Card style={{ padding: 12, gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Pressable
                onPress={() => shiftFocusMonth(-1)}
                hitSlop={8}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: RADII.sm,
                  backgroundColor: colors.muted,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ChevronLeft size={18} color={colors.foreground} />
              </Pressable>

              <Pressable
                onPress={openPicker}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: RADII.sm,
                  backgroundColor: colors.primarySoft,
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 13.5,
                    color: colors.primarySoftFg,
                  }}
                >
                  {focusLabel}
                </Text>
                <ChevronDown size={14} color={colors.primarySoftFg} />
              </Pressable>

              <Pressable
                onPress={() => shiftFocusMonth(1)}
                hitSlop={8}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: RADII.sm,
                  backgroundColor: colors.muted,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ChevronRight size={18} color={colors.foreground} />
              </Pressable>
            </View>

            <View style={{ flexDirection: "row" }}>
              {WEEKDAYS.map((day) => (
                <Text
                  key={day}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    fontFamily: FONT.semibold,
                    fontSize: 10.5,
                    color: colors.subtleText,
                    textTransform: "uppercase",
                  }}
                >
                  {day}
                </Text>
              ))}
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {calendarDays.map((day) => {
                const dateKey = format(day, "yyyy-MM-dd");
                const inMonth = isSameMonth(day, monthBase);
                const inRange = dateKey >= rangeFrom && dateKey <= rangeTo;
                const isToday = dateKey === todayStr;
                const isSelected = dateKey === selectedDate;
                const info = byDate.get(dateKey);

                return (
                  <Pressable
                    key={dateKey}
                    onPress={() => {
                      if (!inRange) {
                        applySingleMonth(dateKey.slice(0, 7), dateKey);
                        return;
                      }
                      setSelectedDate(dateKey);
                      setDetailScope("day");
                    }}
                    style={{
                      width: "14.2857%",
                      aspectRatio: 1,
                      padding: 2,
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        borderRadius: RADII.sm,
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 3,
                        backgroundColor: isSelected
                          ? colors.primary
                          : isToday
                            ? colors.primarySoft
                            : "transparent",
                        borderWidth: isToday && !isSelected ? 1 : 0,
                        borderColor: colors.primary,
                        opacity: inMonth && inRange ? 1 : 0.32,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily:
                            isSelected || isToday ? FONT.bold : FONT.medium,
                          fontSize: 12.5,
                          color: isSelected
                            ? "#ffffff"
                            : isToday
                              ? colors.primarySoftFg
                              : colors.foreground,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {format(day, "d")}
                      </Text>
                      <View
                        style={{
                          flexDirection: "row",
                          gap: 3,
                          height: 5,
                          alignItems: "center",
                        }}
                      >
                        {info && info.income > 0 ? (
                          <View
                            style={{
                              width: 4.5,
                              height: 4.5,
                              borderRadius: 2.25,
                              backgroundColor: isSelected
                                ? "#a7f3d0"
                                : colors.chartIncome,
                            }}
                          />
                        ) : null}
                        {info && info.expense > 0 ? (
                          <View
                            style={{
                              width: 4.5,
                              height: 4.5,
                              borderRadius: 2.25,
                              backgroundColor: isSelected
                                ? "#fecaca"
                                : colors.chartExpense,
                            }}
                          />
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Day / Range toggle */}
          <SegmentedToggle
            options={[
              { value: "day", label: formatDate(selectedDate) },
              {
                value: "range",
                label: isCustomRange ? "Full range" : `All in ${focusLabel}`,
              },
            ]}
            value={detailScope}
            onChange={setDetailScope}
          />

          {/* Selected Day Summary */}
          {detailScope === "day" ? (
            <Card padded={false} style={{ flexDirection: "row" }}>
              <View style={{ flex: 1, padding: 14, gap: 2 }}>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 10.5,
                    textTransform: "uppercase",
                    color: colors.subtleText,
                  }}
                >
                  Day Income
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 15,
                    color: colors.income,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  +{formatCurrency(dayBucket.income, displayCurrency)}
                </Text>
              </View>
              <View style={{ width: 1, backgroundColor: colors.border }} />
              <View style={{ flex: 1, padding: 14, gap: 2 }}>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 10.5,
                    textTransform: "uppercase",
                    color: colors.subtleText,
                  }}
                >
                  Day Expense
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 15,
                    color: colors.expense,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  -{formatCurrency(dayBucket.expense, displayCurrency)}
                </Text>
              </View>
            </Card>
          ) : null}

          {/* Details List */}
          {(detailScope === "day" ? dayBucket.rows : txs).length === 0 ? (
            <EmptyState
              icon={<CalendarIcon size={20} color={colors.primarySoftFg} />}
              title={
                detailScope === "day"
                  ? "No transactions on this date"
                  : "No transactions in this range"
              }
              description="Open the calendar filter to pick another date range, month, or year."
            />
          ) : detailScope === "day" ? (
            <Card padded={false}>
              {dayBucket.rows.map((tx, idx) => (
                <View key={tx.id}>
                  {idx > 0 ? <Divider inset={66} /> : null}
                  <TxRow
                    tx={tx}
                    currency={displayCurrency}
                    showOwner={isSuperAdmin && selectedUser === "all"}
                  />
                </View>
              ))}
            </Card>
          ) : (
            <View style={{ gap: 12 }}>
              {groupedDates.map(([dateKey, bucket]) => (
                <View key={dateKey} style={{ gap: 6 }}>
                  <Pressable
                    onPress={() => {
                      setSelectedDate(dateKey);
                      setDetailScope("day");
                    }}
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      paddingHorizontal: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: FONT.bold,
                        fontSize: 12.5,
                        color: colors.foreground,
                      }}
                    >
                      {formatDate(dateKey)}
                    </Text>
                    <Text
                      style={{
                        fontFamily: FONT.semibold,
                        fontSize: 11.5,
                        color: colors.mutedForeground,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {bucket.income > 0
                        ? `+${formatCompactCurrency(bucket.income, displayCurrency)} `
                        : ""}
                      {bucket.expense > 0
                        ? `-${formatCompactCurrency(bucket.expense, displayCurrency)}`
                        : ""}
                    </Text>
                  </Pressable>
                  <Card padded={false}>
                    {bucket.rows.map((tx, idx) => (
                      <View key={tx.id}>
                        {idx > 0 ? <Divider inset={66} /> : null}
                        <TxRow
                          tx={tx}
                          currency={displayCurrency}
                          showOwner={isSuperAdmin && selectedUser === "all"}
                        />
                      </View>
                    ))}
                  </Card>
                </View>
              ))}
            </View>
          )}
        </CenteredColumn>
      </ScrollView>

      {/* Interactive Calendar Date Range, Month & Year Popup */}
      <ModalSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Calendar & Date Range"
        description="Select a preset, type exact dates, or pick a month, year, and range below."
      >
        {/* Presets */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {[
            { id: "this_month" as const, label: "This Month" },
            { id: "last_3m" as const, label: "Last 3 Months" },
            { id: "last_6m" as const, label: "Last 6 Months" },
            { id: "last_12m" as const, label: "Last 12 Months" },
            { id: "this_year" as const, label: "This Year" },
          ].map((p) => (
            <Pressable
              key={p.id}
              onPress={() => applyPreset(p.id)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 7,
                borderRadius: RADII.sm,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.muted,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Exact From / To Inputs */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <InputField
              label="From (YYYY-MM-DD)"
              value={draftFrom}
              onChangeText={(val) => {
                setDraftFrom(val);
                if (isValidDateStr(val)) setPickerMonthKey(val.slice(0, 7));
              }}
              placeholder="2025-06-01"
              maxLength={10}
            />
          </View>
          <View style={{ flex: 1 }}>
            <InputField
              label="To (YYYY-MM-DD)"
              value={draftTo}
              onChangeText={(val) => {
                setDraftTo(val);
                if (isValidDateStr(val)) setPickerMonthKey(val.slice(0, 7));
              }}
              placeholder="2026-06-01"
              maxLength={10}
            />
          </View>
        </View>

        {/* Year Jump Pills */}
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 11.5,
              color: colors.foreground,
            }}
          >
            Jump to Year
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {yearOptions.map((y) => {
              const active = pickerYearVal === y;
              return (
                <Pressable
                  key={y}
                  onPress={() =>
                    setPickerMonthKey(
                      `${y}-${String(pickerMonthIdx + 1).padStart(2, "0")}`
                    )
                  }
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: RADII.full,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color: active ? colors.primarySoftFg : colors.foreground,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {y}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Month Jump Pills */}
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 11.5,
              color: colors.foreground,
            }}
          >
            Jump to Month
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6 }}
          >
            {SHORT_MONTHS.map((m, idx) => {
              const active = pickerMonthIdx === idx;
              return (
                <Pressable
                  key={m}
                  onPress={() =>
                    setPickerMonthKey(
                      `${pickerYearVal}-${String(idx + 1).padStart(2, "0")}`
                    )
                  }
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: RADII.full,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {m}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Interactive Range Grid */}
        <View
          style={{
            borderRadius: RADII.md,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
            padding: 10,
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Pressable
              onPress={() =>
                setPickerMonthKey(
                  format(subMonths(pickerMonthBase, 1), "yyyy-MM")
                )
              }
              hitSlop={8}
            >
              <ChevronLeft size={18} color={colors.foreground} />
            </Pressable>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 13,
                color: colors.foreground,
              }}
            >
              {format(pickerMonthBase, "MMMM yyyy")}
            </Text>
            <Pressable
              onPress={() =>
                setPickerMonthKey(
                  format(addMonths(pickerMonthBase, 1), "yyyy-MM")
                )
              }
              hitSlop={8}
            >
              <ChevronRight size={18} color={colors.foreground} />
            </Pressable>
          </View>

          <Text
            style={{
              fontFamily: FONT.medium,
              fontSize: 11,
              color: colors.subtleText,
              textAlign: "center",
            }}
          >
            {draftStep === "start"
              ? "Tap start date on the calendar"
              : "Now tap end date to complete range"}
          </Text>

          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {pickerDays.map((d) => {
              const k = format(d, "yyyy-MM-dd");
              const inM = isSameMonth(d, pickerMonthBase);
              const isEdge = k === draftFrom || k === draftTo;
              const inBetween =
                draftFrom && draftTo && k > draftFrom && k < draftTo;
              return (
                <Pressable
                  key={k}
                  onPress={() => handlePickerDayPress(k)}
                  style={{ width: "14.2857%", height: 34, padding: 2 }}
                >
                  <View
                    style={{
                      flex: 1,
                      borderRadius: RADII.sm,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isEdge
                        ? colors.primary
                        : inBetween
                          ? colors.primarySoft
                          : "transparent",
                      opacity: inM ? 1 : 0.35,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: FONT.semibold,
                        fontSize: 12,
                        color: isEdge
                          ? "#ffffff"
                          : inBetween
                            ? colors.primarySoftFg
                            : colors.foreground,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {format(d, "d")}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setPickerOpen(false)}
          />
          <Button
            title="Apply filter"
            style={{ flex: 1.5 }}
            onPress={() => applyRange(draftFrom, draftTo)}
          />
        </View>
      </ModalSheet>
    </View>
  );
}

function TxRow({
  tx,
  currency,
  showOwner,
}: {
  tx: CalendarTx;
  currency: string;
  showOwner: boolean;
}) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 12,
        paddingHorizontal: 14,
        gap: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          flex: 1,
        }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 11,
            backgroundColor: tx.categories?.color ?? "#6b7280",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CategoryIcon name={tx.categories?.icon} size={17} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: FONT.semibold,
              fontSize: 13.5,
              color: colors.foreground,
            }}
          >
            {tx.description || tx.categories?.name || "Untitled"}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: FONT.regular,
                fontSize: 11.5,
                color: colors.subtleText,
              }}
            >
              {tx.categories?.name ?? "Uncategorized"} ·{" "}
              {tx.accounts?.name ?? "Account"}
            </Text>
            {showOwner && tx.owner_name ? (
              <Badge label={tx.owner_name} variant="primary" />
            ) : null}
          </View>
        </View>
      </View>
      <Text
        style={{
          fontFamily: FONT.bold,
          fontSize: 13.5,
          color: tx.type === "income" ? colors.income : colors.foreground,
          fontVariant: ["tabular-nums"],
        }}
      >
        {tx.type === "income" ? "+" : "-"}
        {formatCurrency(Number(tx.amount), currency)}
      </Text>
    </View>
  );
}
