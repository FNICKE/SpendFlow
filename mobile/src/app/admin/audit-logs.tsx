import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { Activity, Search, ShieldAlert } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { formatDateTime, sanitizeSearchQuery } from "@/lib/format";
import { FONT, MAX_APP_WIDTH } from "@/constants/theme";
import type { AuditAction, AuditLog } from "@/types";
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  ModalSheet,
} from "@/components/primitives";

const ACTION_VARIANT: Record<
  AuditAction,
  "income" | "primary" | "expense" | "warning" | "neutral"
> = {
  INSERT: "income",
  UPDATE: "primary",
  DELETE: "expense",
  SIGN_UP: "income",
  SIGN_IN: "primary",
  EMAIL_CONFIRMED: "income",
  PASSWORD_CHANGE: "warning",
  AUTH_UPDATE: "warning",
};

export default function AuditLogsScreen() {
  const { isSuperAdmin, colors } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [searchText, setSearchText] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const loadLogs = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setError(null);
    let query = supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    const safeQ = sanitizeSearchQuery(appliedQuery);
    if (safeQ) {
      query = query.or(`summary.ilike.%${safeQ}%,actor_email.ilike.%${safeQ}%`);
    }

    const { data, error: qErr } = await query;
    if (qErr) setError(qErr.message);
    setLogs((data ?? []) as AuditLog[]);
    setLoading(false);
  }, [isSuperAdmin, appliedQuery]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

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
          description="Only super admin accounts can view audit logs."
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={logs}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadLogs().finally(() => setRefreshing(false));
            }}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{
          padding: 16,
          gap: 10,
          paddingBottom: 40,
          width: "100%",
          maxWidth: MAX_APP_WIDTH + 32,
          alignSelf: "center",
        }}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <InputField
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={() => setAppliedQuery(searchText)}
              returnKeyType="search"
              placeholder="Search summary or email..."
              rightAccessory={
                <Pressable
                  onPress={() => setAppliedQuery(searchText)}
                  hitSlop={8}
                >
                  <Search size={18} color={colors.mutedForeground} />
                </Pressable>
              }
            />
            {error ? <ErrorBanner message={error} /> : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState label="Loading audit logs..." />
          ) : (
            <EmptyState
              icon={<Activity size={22} color={colors.primarySoftFg} />}
              title="No matching audit events"
              description="Auth events and data changes appear here automatically."
            />
          )
        }
        renderItem={({ item: log }) => (
          <Pressable onPress={() => setSelected(log)}>
            <Card style={{ gap: 6, padding: 14 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Badge
                  label={log.action}
                  variant={ACTION_VARIANT[log.action] ?? "neutral"}
                />
                <Text
                  style={{
                    fontFamily: FONT.regular,
                    fontSize: 11,
                    color: colors.subtleText,
                  }}
                >
                  {formatDateTime(log.created_at)}
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 13.5,
                  color: colors.foreground,
                }}
              >
                {log.summary}
              </Text>
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 11.5,
                  color: colors.mutedForeground,
                }}
              >
                {log.actor_email || "System"} · {log.entity_type}
              </Text>
            </Card>
          </Pressable>
        )}
      />

      <ModalSheet
        visible={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Audit Event Details"
        description={selected?.summary}
      >
        {selected ? (
          <View style={{ gap: 12 }}>
            <Text
              selectable
              style={{
                fontFamily: FONT.regular,
                fontSize: 12,
                color: colors.mutedForeground,
              }}
            >
              {selected.actor_email || "System"} ·{" "}
              {formatDateTime(selected.created_at)}
            </Text>
            <View style={{ gap: 4 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                Before (old_data)
              </Text>
              <View
                style={{
                  backgroundColor: colors.muted,
                  borderRadius: 10,
                  padding: 10,
                }}
              >
                <Text
                  selectable
                  style={{
                    fontFamily: FONT.regular,
                    fontSize: 11,
                    color: colors.foreground,
                  }}
                >
                  {selected.old_data
                    ? JSON.stringify(selected.old_data, null, 2)
                    : "null"}
                </Text>
              </View>
            </View>
            <View style={{ gap: 4 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                After (new_data)
              </Text>
              <View
                style={{
                  backgroundColor: colors.muted,
                  borderRadius: 10,
                  padding: 10,
                }}
              >
                <Text
                  selectable
                  style={{
                    fontFamily: FONT.regular,
                    fontSize: 11,
                    color: colors.foreground,
                  }}
                >
                  {selected.new_data
                    ? JSON.stringify(selected.new_data, null, 2)
                    : "null"}
                </Text>
              </View>
            </View>
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
