import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Activity, ShieldAlert } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { formatCurrency, formatDate } from "@/lib/format";
import type { CurrencyCode, Profile } from "@/types";
import { FONT } from "@/constants/theme";
import {
  Badge,
  Button,
  Card,
  CenteredColumn,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SegmentedToggle,
} from "@/components/primitives";

export default function AdminScreen() {
  const { isSuperAdmin, profile, colors } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<"users" | "accounts" | "transactions">("users");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [accounts, setAccounts] = useState<
    { id: string; user_id: string; name: string; type: string; opening_balance: number }[]
  >([]);
  const [txs, setTxs] = useState<
    {
      id: string;
      user_id: string;
      type: "income" | "expense";
      amount: number;
      transaction_date: string;
      description: string | null;
    }[]
  >([]);
  const [txCount, setTxCount] = useState(0);
  const [budgetCount, setBudgetCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setError(null);
    const [pRes, aRes, tRes, tcRes, bcRes] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("accounts").select("id, user_id, name, type, opening_balance"),
      supabase
        .from("transactions")
        .select("id, user_id, type, amount, transaction_date, description")
        .order("transaction_date", { ascending: false })
        .limit(100),
      supabase.from("transactions").select("id", { count: "exact", head: true }),
      supabase.from("budgets").select("id", { count: "exact", head: true }),
    ]);

    const err = pRes.error || aRes.error || tRes.error || tcRes.error || bcRes.error;
    if (err) setError(err.message);
    setProfiles((pRes.data ?? []) as Profile[]);
    setAccounts(aRes.data ?? []);
    setTxs(tRes.data ?? []);
    setTxCount(tcRes.count ?? 0);
    setBudgetCount(bcRes.count ?? 0);
    setLoading(false);
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles]
  );

  const totalsByCurrency = useMemo(() => {
    const map = new Map<CurrencyCode, { income: number; expense: number }>();
    for (const tx of txs) {
      const cur = profileMap.get(tx.user_id)?.currency ?? profile?.currency ?? "INR";
      const entry = map.get(cur) ?? { income: 0, expense: 0 };
      if (tx.type === "income") entry.income += Number(tx.amount);
      else entry.expense += Number(tx.amount);
      map.set(cur, entry);
    }
    return Array.from(map.entries());
  }, [txs, profileMap, profile?.currency]);

  if (!isSuperAdmin) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: 20,
          justifyContent: "center",
        }}
      >
        <EmptyState
          icon={<ShieldAlert size={24} color={colors.expense} />}
          title="Access restricted"
          description="Only super admin accounts can view this console."
        />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading overview..." />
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
          onRefresh={() => {
            setRefreshing(true);
            void loadOverview().finally(() => setRefreshing(false));
          }}
          tintColor={colors.primary}
        />
      }
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      <CenteredColumn style={{ gap: 12 }}>
      <Button
        title="Open Audit Logs"
        variant="outline"
        icon={<Activity size={16} color={colors.primary} />}
        onPress={() => router.push("/admin/audit-logs")}
      />

      {error ? <ErrorBanner message={error} /> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {[
          { label: "Users", val: profiles.length },
          { label: "Accounts", val: accounts.length },
          { label: "Transactions", val: txCount },
          { label: "Budgets", val: budgetCount },
        ].map((k) => (
          <Card key={k.label} style={{ width: "48%", gap: 4 }}>
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 11,
                letterSpacing: 0.5,
                color: colors.mutedForeground,
                textTransform: "uppercase",
              }}
            >
              {k.label}
            </Text>
            <Text
              style={{
                fontFamily: FONT.extrabold,
                fontSize: 22,
                letterSpacing: -0.4,
                color: colors.foreground,
                fontVariant: ["tabular-nums"],
              }}
            >
              {k.val}
            </Text>
          </Card>
        ))}
      </View>

      {totalsByCurrency.length > 0 ? (
        <Card style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 11,
              letterSpacing: 0.5,
              color: colors.mutedForeground,
              textTransform: "uppercase",
            }}
          >
            Recent Totals by Currency (last 100 tx)
          </Text>
          {totalsByCurrency.map(([cur, v]) => (
            <View
              key={cur}
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 13,
                  color: colors.foreground,
                }}
              >
                {cur}
              </Text>
              <Text
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 12,
                  color: colors.mutedForeground,
                  fontVariant: ["tabular-nums"],
                }}
              >
                In {formatCurrency(v.income, cur)} · Out{" "}
                {formatCurrency(v.expense, cur)}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      <SegmentedToggle
        options={[
          { value: "users", label: "Users" },
          { value: "accounts", label: "Accounts" },
          { value: "transactions", label: "Txns" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "users"
        ? profiles.map((p) => (
            <Card key={p.id} style={{ gap: 6 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 14.5,
                    color: colors.foreground,
                  }}
                >
                  {p.full_name || "User"}
                </Text>
                <Badge
                  label={p.role}
                  variant={p.role === "super_admin" ? "primary" : "neutral"}
                />
              </View>
              <Text
                selectable
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 12,
                  color: colors.mutedForeground,
                }}
              >
                {p.email ?? "No email"} · {p.currency}
              </Text>
            </Card>
          ))
        : null}

      {tab === "accounts"
        ? accounts.map((a) => {
            const owner = profileMap.get(a.user_id);
            const cur = owner?.currency ?? "INR";
            return (
              <Card
                key={a.id}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <View>
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 14,
                      color: colors.foreground,
                    }}
                  >
                    {a.name}
                  </Text>
                  <Text
                    style={{
                      fontFamily: FONT.regular,
                      fontSize: 12,
                      color: colors.subtleText,
                    }}
                  >
                    {owner?.full_name || "User"} · {a.type}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 13.5,
                    color: colors.foreground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatCurrency(Number(a.opening_balance), cur)}
                </Text>
              </Card>
            );
          })
        : null}

      {tab === "transactions"
        ? txs.map((tx) => {
            const owner = profileMap.get(tx.user_id);
            const cur = owner?.currency ?? "INR";
            return (
              <Card
                key={tx.id}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 13.5,
                      color: colors.foreground,
                    }}
                  >
                    {tx.description || "Untitled"}
                  </Text>
                  <Text
                    style={{
                      fontFamily: FONT.regular,
                      fontSize: 11.5,
                      color: colors.subtleText,
                    }}
                  >
                    {owner?.full_name || "User"} ·{" "}
                    {formatDate(tx.transaction_date)}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 13.5,
                    color:
                      tx.type === "income" ? colors.income : colors.expense,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {tx.type === "income" ? "+" : "-"}
                  {formatCurrency(Number(tx.amount), cur)}
                </Text>
              </Card>
            );
          })
        : null}
      </CenteredColumn>
    </ScrollView>
  );
}
