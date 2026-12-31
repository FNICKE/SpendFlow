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
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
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
  LoadingState,
  SegmentedToggle,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

  const [monthKey, setMonthKey] = useState(todayStr.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [detailScope, setDetailScope] = useState<"day" | "month">("day");
  const [selectedUser, setSelectedUser] = useState<string>(user?.id ?? "");
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);

  const [txs, setTxs] = useState<CalendarTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { monthStart, monthEnd, label } = useMemo(
    () => getMonthRange(monthKey),
    [monthKey]
  );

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
    const activeUserFilter = isSuperAdmin ? selectedUser || user.id : user.id;

    let query = supabase
      .from("transactions")
      .select(
        "*, accounts(id, name, type), categories(id, name, color, icon, type)"
      )
      .gte("transaction_date", monthStart)
      .lte("transaction_date", monthEnd)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (activeUserFilter !== "all") {
      query = query.eq("user_id", activeUserFilter);
    }

    const { data, error: qErr } = await query;
    if (qErr) {
      setError(qErr.message);
      setLoading(false);
      return;
    }

    const ownerById = new Map(userOptions.map((u) => [u.id, u.label]));
    const rows = ((data ?? []) as unknown as TransactionWithRelations[]).map(
      (tx) => ({
        ...tx,
        owner_name: isSuperAdmin ? ownerById.get(tx.user_id) ?? "User" : undefined,
      })
    );
    setTxs(rows);
    setLoading(false);
  }, [user, isSuperAdmin, selectedUser, monthStart, monthEnd, userOptions]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCalendar();
    setRefreshing(false);
  };

  const monthBase = useMemo(() => parseISO(`${monthKey}-01`), [monthKey]);
  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthBase), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(monthBase), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [monthBase]);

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

  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of txs) {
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

  const shiftMonth = (delta: number) => {
    const next = format(
      delta > 0 ? addMonths(monthBase, 1) : subMonths(monthBase, 1),
      "yyyy-MM"
    );
    setMonthKey(next);
    setSelectedDate(todayStr.startsWith(next) ? todayStr : `${next}-01`);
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

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading calendar..." />
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          tintColor={colors.primary}
        />
      }
      contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
    >
      <CenteredColumn style={{ gap: 14 }}>
        {/* Month switcher + Today button */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: RADII.md,
              paddingHorizontal: 6,
              height: 42,
            }}
          >
            <Pressable
              onPress={() => shiftMonth(-1)}
              hitSlop={8}
              style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
            >
              <ChevronLeft size={18} color={colors.foreground} />
            </Pressable>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 13.5,
                color: colors.foreground,
              }}
            >
              {label}
            </Text>
            <Pressable
              onPress={() => shiftMonth(1)}
              hitSlop={8}
              style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
            >
              <ChevronRight size={18} color={colors.foreground} />
            </Pressable>
          </View>
          <Button
            size="sm"
            variant="outline"
            title="Today"
            onPress={() => {
              setMonthKey(todayStr.slice(0, 7));
              setSelectedDate(todayStr);
              setDetailScope("day");
            }}
            style={{ height: 42 }}
          />
        </View>

        {/* User picker (Super Admin only) */}
        {isSuperAdmin && userOptions.length > 0 ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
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
                      backgroundColor: active ? colors.primarySoft : colors.card,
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

        {/* Month totals */}
        <Card padded={false} style={{ flexDirection: "row" }}>
          <View style={{ flex: 1, padding: 13, gap: 2 }}>
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 10,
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
              +{formatCompactCurrency(monthTotals.income, displayCurrency)}
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: colors.border }} />
          <View style={{ flex: 1, padding: 13, gap: 2 }}>
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 10,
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
              -{formatCompactCurrency(monthTotals.expense, displayCurrency)}
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: colors.border }} />
          <View style={{ flex: 1, padding: 13, gap: 2 }}>
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 10,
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
              {monthTotals.activeDays} ({txs.length})
            </Text>
          </View>
        </Card>

        {/* Month Calendar Grid */}
        <Card style={{ padding: 12, gap: 8 }}>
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
              const isToday = dateKey === todayStr;
              const isSelected = dateKey === selectedDate;
              const info = byDate.get(dateKey);

              return (
                <Pressable
                  key={dateKey}
                  onPress={() => {
                    if (!inMonth) {
                      setMonthKey(dateKey.slice(0, 7));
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
                      opacity: inMonth ? 1 : 0.32,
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

        {/* Day / Month toggle */}
        <SegmentedToggle
          options={[
            { value: "day", label: formatDate(selectedDate) },
            { value: "month", label: `All in ${label}` },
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
                : "No transactions this month"
            }
            description="Tap any date with a colored dot to see its entries."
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
