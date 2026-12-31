import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  ArrowLeftRight,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import {
  formatCurrency,
  formatDate,
  sanitizeSearchQuery,
} from "@/lib/format";
import type { TransactionWithRelations } from "@/types";
import { FONT, MAX_APP_WIDTH, RADII } from "@/constants/theme";
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  SegmentedToggle,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";
import { TransactionSheet } from "@/components/transaction-sheet";

const PAGE_SIZE = 25;

export default function TransactionsScreen() {
  const { user, profile, colors, refreshData } = useAuth();
  const currency = profile?.currency ?? "INR";

  const [items, setItems] = useState<TransactionWithRelations[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income">(
    "all"
  );
  const [searchText, setSearchText] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionWithRelations | null>(null);

  const fetchPage = useCallback(
    async (offset: number, append: boolean) => {
      if (!user) return;
      setError(null);
      try {
        let query = supabase
          .from("transactions")
          .select(
            "*, accounts(id, name, type), categories(id, name, color, icon, type)",
            { count: "exact" }
          )
          .eq("user_id", user.id)
          .order("transaction_date", { ascending: false })
          .order("created_at", { ascending: false });

        if (typeFilter !== "all") query = query.eq("type", typeFilter);
        const safeQ = sanitizeSearchQuery(appliedQuery);
        if (safeQ) query = query.ilike("description", `%${safeQ}%`);

        const { data, count, error: qErr } = await query.range(
          offset,
          offset + PAGE_SIZE - 1
        );
        if (qErr) {
          setError(qErr.message);
          return;
        }
        const rows = (data ?? []) as unknown as TransactionWithRelations[];
        setItems((prev) => (append ? [...prev, ...rows] : rows));
        setTotalCount(count ?? rows.length);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load transactions."
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [user, typeFilter, appliedQuery]
  );

  useEffect(() => {
    setLoading(true);
    void fetchPage(0, false);
  }, [fetchPage]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshData(), fetchPage(0, false)]);
    setRefreshing(false);
  };

  const handleDelete = (tx: TransactionWithRelations) => {
    Alert.alert("Delete transaction?", "This action cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!user) return;
            const { error: delErr } = await supabase
              .from("transactions")
              .delete()
              .eq("id", tx.id)
              .eq("user_id", user.id);
            if (delErr) {
              Alert.alert("Delete failed", delErr.message);
              return;
            }
            if (tx.receipt_path) {
              await supabase.storage.from("receipts").remove([tx.receipt_path]);
            }
            await Promise.all([refreshData(), fetchPage(0, false)]);
          })();
        },
      },
    ]);
  };

  const openReceipt = async (receiptPath: string) => {
    const { data, error: urlErr } = await supabase.storage
      .from("receipts")
      .createSignedUrl(receiptPath, 300);
    if (urlErr || !data?.signedUrl) {
      Alert.alert(
        "Receipt unavailable",
        urlErr?.message ?? "Could not create viewing link."
      );
      return;
    }
    await Linking.openURL(data.signedUrl);
  };

  const canLoadMore = items.length < totalCount;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{
          padding: 16,
          paddingBottom: 96,
          width: "100%",
          maxWidth: MAX_APP_WIDTH + 32,
          alignSelf: "center",
        }}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 14 }}>
            <InputField
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={() => setAppliedQuery(searchText)}
              returnKeyType="search"
              placeholder="Search transactions..."
              rightAccessory={
                <Pressable
                  onPress={() => setAppliedQuery(searchText)}
                  hitSlop={8}
                >
                  <Search size={17} color={colors.subtleText} />
                </Pressable>
              }
            />
            <SegmentedToggle
              options={[
                { value: "all", label: "All" },
                {
                  value: "expense",
                  label: "Expenses",
                  activeColor: colors.expense,
                },
                {
                  value: "income",
                  label: "Income",
                  activeColor: colors.income,
                },
              ]}
              value={typeFilter}
              onChange={setTypeFilter}
            />
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingHorizontal: 2,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 12,
                  color: colors.subtleText,
                }}
              >
                {totalCount} {totalCount === 1 ? "entry" : "entries"}
              </Text>
              <Button
                size="sm"
                title="Add"
                icon={<Plus size={14} color="#ffffff" />}
                onPress={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
              />
            </View>
            {error ? <ErrorBanner message={error} /> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState label="Loading transactions..." />
          ) : (
            <EmptyState
              icon={<ArrowLeftRight size={20} color={colors.primarySoftFg} />}
              title="No matching transactions"
              description="Tap + to add a transaction or adjust your filters."
            />
          )
        }
        renderItem={({ item: tx, index }) => {
          const isFirst = index === 0;
          const isLast = index === items.length - 1;
          return (
            <View
              style={{
                backgroundColor: colors.card,
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderTopWidth: isFirst ? 1 : 0,
                borderBottomWidth: isLast ? 1 : StyleSheet.hairlineWidth,
                borderColor: colors.border,
                borderTopLeftRadius: isFirst ? RADII.lg : 0,
                borderTopRightRadius: isFirst ? RADII.lg : 0,
                borderBottomLeftRadius: isLast ? RADII.lg : 0,
                borderBottomRightRadius: isLast ? RADII.lg : 0,
                paddingVertical: 13,
                paddingHorizontal: 15,
                gap: 8,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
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
                  <View style={{ flex: 1, gap: 1 }}>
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
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: FONT.regular,
                        fontSize: 11.5,
                        color: colors.subtleText,
                      }}
                    >
                      {tx.categories?.name ?? "Uncategorized"} ·{" "}
                      {formatDate(tx.transaction_date)}
                    </Text>
                  </View>
                </View>

                <Text
                  selectable
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 14,
                    letterSpacing: -0.25,
                    color:
                      tx.type === "income" ? colors.income : colors.foreground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {tx.type === "income" ? "+" : "-"}
                  {formatCurrency(Number(tx.amount), currency)}
                </Text>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingLeft: 49,
                }}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <Badge label={tx.accounts?.name ?? "Account"} />
                  {tx.receipt_path ? (
                    <Pressable
                      onPress={() => void openReceipt(tx.receipt_path!)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: RADII.full,
                        backgroundColor: colors.primarySoft,
                      }}
                    >
                      <Paperclip size={11} color={colors.primarySoftFg} />
                      <Text
                        style={{
                          fontFamily: FONT.semibold,
                          fontSize: 10.5,
                          color: colors.primarySoftFg,
                        }}
                      >
                        Receipt
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={{ flexDirection: "row", gap: 14 }}>
                  <Pressable
                    onPress={() => {
                      setEditing(tx);
                      setSheetOpen(true);
                    }}
                    hitSlop={8}
                    accessibilityLabel="Edit transaction"
                  >
                    <Pencil size={15} color={colors.subtleText} />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDelete(tx)}
                    hitSlop={8}
                    accessibilityLabel="Delete transaction"
                  >
                    <Trash2 size={15} color={colors.expense} />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          canLoadMore ? (
            <Button
              title={loadingMore ? "Loading..." : "Load more"}
              variant="outline"
              loading={loadingMore}
              style={{ marginTop: 12 }}
              onPress={() => {
                setLoadingMore(true);
                void fetchPage(items.length, true);
              }}
            />
          ) : undefined
        }
      />

      <TransactionSheet
        visible={sheetOpen}
        transaction={editing}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        onSaved={() => void fetchPage(0, false)}
      />
    </View>
  );
}
