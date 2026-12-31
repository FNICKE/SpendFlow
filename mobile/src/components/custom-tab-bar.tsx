import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  ArrowLeftRight,
  CreditCard,
  LayoutDashboard,
  MoreHorizontal,
  PiggyBank,
  type LucideIcon,
} from "lucide-react-native";
import { useAuth } from "@/providers/auth-provider";
import { useLanguage } from "@/providers/language-provider";
import { useNav } from "@/providers/nav-provider";
import { FONT, RADII } from "@/constants/theme";
import type { TranslationKey } from "@/lib/i18n";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const TAB_META: Record<string, { labelKey: TranslationKey; icon: LucideIcon }> = {
  index: { labelKey: "navOverview", icon: LayoutDashboard },
  transactions: { labelKey: "navTransactions", icon: ArrowLeftRight },
  budgets: { labelKey: "navBudgets", icon: PiggyBank },
  accounts: { labelKey: "navAccounts", icon: CreditCard },
  more: { labelKey: "navMore", icon: MoreHorizontal },
};

/**
 * Custom bottom tab bar built with flex sizing + safe-area bottom inset
 * so labels never clip on iOS, Android, or web browsers.
 * Automatically hidden on wide screens where the persistent sidebar shows.
 */
export function CustomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const { colors, isDark } = useAuth();
  const { t } = useLanguage();
  const { isWideLayout } = useNav();

  if (isWideLayout) return null;

  const bottomPad = Math.max(insets.bottom, 12);

  return (
    <View
      style={{
        backgroundColor: colors.sidebar,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
        paddingTop: 9,
        paddingBottom: bottomPad,
        paddingHorizontal: 6,
        boxShadow: isDark
          ? "0 -8px 24px rgba(0, 0, 0, 0.35)"
          : "0 -6px 24px rgba(16, 24, 40, 0.06)",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          maxWidth: 640,
          width: "100%",
          alignSelf: "center",
        }}
      >
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const options = descriptors[route.key]?.options;
          const meta = TAB_META[route.name];
          const label = meta
            ? t(meta.labelKey)
            : typeof options?.title === "string"
              ? options.title
              : route.name;
          const Icon = meta?.icon ?? MoreHorizontal;

          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              if (process.env.EXPO_OS === "ios") {
                void Haptics.selectionAsync();
              }
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                paddingVertical: 2,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <View
                style={{
                  minWidth: 48,
                  height: 30,
                  borderRadius: RADII.full,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: isFocused
                    ? colors.primarySoft
                    : "transparent",
                }}
              >
                <Icon
                  size={20}
                  color={isFocused ? colors.primary : colors.subtleText}
                  strokeWidth={isFocused ? 2.25 : 1.85}
                />
              </View>
              <Text
                numberOfLines={1}
                allowFontScaling={false}
                style={{
                  fontFamily: isFocused ? FONT.semibold : FONT.medium,
                  fontSize: 11,
                  lineHeight: 15,
                  letterSpacing: -0.1,
                  color: isFocused ? colors.primary : colors.subtleText,
                  includeFontPadding: false,
                  textAlign: "center",
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
