import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { usePathname, useRouter, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tags,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { useAuth } from "@/providers/auth-provider";
import { useLanguage } from "@/providers/language-provider";
import { useNav } from "@/providers/nav-provider";
import { LANGUAGES, type TranslationKey } from "@/lib/i18n";
import { FONT, RADII } from "@/constants/theme";

export const SIDEBAR_WIDTH = 272;

interface NavItem {
  labelKey: TranslationKey;
  href: Href;
  match: (pathname: string) => boolean;
  icon: LucideIcon;
}

interface NavGroup {
  titleKey: TranslationKey;
  items: NavItem[];
}

const MAIN_GROUP: NavGroup = {
  titleKey: "groupMain",
  items: [
    {
      labelKey: "navOverview",
      href: "/(tabs)",
      match: (p) => p === "/" || p === "/index" || p === "/(tabs)",
      icon: LayoutDashboard,
    },
    {
      labelKey: "navTransactions",
      href: "/(tabs)/transactions",
      match: (p) => p.startsWith("/transactions") || p.startsWith("/(tabs)/transactions"),
      icon: ArrowLeftRight,
    },
    {
      labelKey: "navCalendar",
      href: "/calendar",
      match: (p) => p.startsWith("/calendar"),
      icon: Calendar,
    },
    {
      labelKey: "navRecurring",
      href: "/recurring",
      match: (p) => p.startsWith("/recurring"),
      icon: Repeat,
    },
    {
      labelKey: "navBudgets",
      href: "/(tabs)/budgets",
      match: (p) => p.startsWith("/budgets") || p.startsWith("/(tabs)/budgets"),
      icon: PiggyBank,
    },
    {
      labelKey: "navAccounts",
      href: "/(tabs)/accounts",
      match: (p) => p.startsWith("/accounts") || p.startsWith("/(tabs)/accounts"),
      icon: CreditCard,
    },
  ],
};

const TOOLS_GROUP: NavGroup = {
  titleKey: "groupTools",
  items: [
    {
      labelKey: "navReports",
      href: "/reports",
      match: (p) => p.startsWith("/reports"),
      icon: BarChart3,
    },
    {
      labelKey: "navCategories",
      href: "/categories",
      match: (p) => p.startsWith("/categories"),
      icon: Tags,
    },
    {
      labelKey: "navAssistant",
      href: "/assistant",
      match: (p) => p.startsWith("/assistant"),
      icon: Sparkles,
    },
    {
      labelKey: "navSettings",
      href: "/settings",
      match: (p) => p.startsWith("/settings"),
      icon: Settings,
    },
  ],
};

const ADMIN_GROUP: NavGroup = {
  titleKey: "groupAdmin",
  items: [
    {
      labelKey: "navAdmin",
      href: "/admin",
      match: (p) => p === "/admin" || p === "/admin/index",
      icon: ShieldCheck,
    },
    {
      labelKey: "navAuditLogs",
      href: "/admin/audit-logs",
      match: (p) => p.startsWith("/admin/audit-logs"),
      icon: Activity,
    },
  ],
};

/**
 * Shared navigation content rendered inside both the persistent wide-screen
 * sidebar and the mobile slide-in drawer.
 */
export function SidebarContent({
  onClose,
  persistent = false,
}: {
  onClose?: () => void;
  persistent?: boolean;
}) {
  const { user, profile, isSuperAdmin, isDark, setThemeMode, colors, signOut } =
    useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { openAddTx } = useNav();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const fullName = profile?.full_name || user?.email?.split("@")[0] || "User";
  const initials = fullName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const groups = isSuperAdmin
    ? [MAIN_GROUP, TOOLS_GROUP, ADMIN_GROUP]
    : [MAIN_GROUP, TOOLS_GROUP];

  const handleNavigate = (href: Href) => {
    if (process.env.EXPO_OS === "ios") {
      void Haptics.selectionAsync();
    }
    onClose?.();
    router.navigate(href);
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.sidebar,
        borderRightWidth: persistent ? StyleSheet.hairlineWidth : 0,
        borderRightColor: colors.border,
        paddingTop: Math.max(insets.top, 14),
        paddingBottom: Math.max(insets.bottom, 14),
      }}
    >
      {/* Brand header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 18,
          paddingBottom: 16,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 12px rgba(45, 83, 245, 0.28)",
            }}
          >
            <Wallet size={19} color="#ffffff" strokeWidth={2.1} />
          </LinearGradient>
          <View>
            <Text
              style={{
                fontFamily: FONT.extrabold,
                fontSize: 16.5,
                letterSpacing: -0.4,
                color: colors.foreground,
                lineHeight: 20,
              }}
            >
              SpendFlow
            </Text>
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 10,
                letterSpacing: 1.0,
                color: colors.subtleText,
                textTransform: "uppercase",
                marginTop: 1,
              }}
            >
              {t("brandSub")}
            </Text>
          </View>
        </View>

        {!persistent && onClose ? (
          <Pressable
            onPress={onClose}
            accessibilityLabel="Close menu"
            hitSlop={8}
            style={({ pressed }) => ({
              width: 34,
              height: 34,
              borderRadius: RADII.full,
              backgroundColor: pressed ? colors.muted : colors.background,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
            })}
          >
            <X size={17} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      {/* Primary Add Transaction button */}
      <View style={{ paddingHorizontal: 14, marginBottom: 14 }}>
        <Pressable
          onPress={() => {
            if (process.env.EXPO_OS === "ios") {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
            openAddTx();
          }}
          style={({ pressed }) => ({
            borderRadius: RADII.md,
            overflow: "hidden",
            opacity: pressed ? 0.88 : 1,
            transform: [{ scale: pressed ? 0.985 : 1 }],
            boxShadow: "0 6px 16px rgba(51, 92, 255, 0.25)",
          })}
        >
          <LinearGradient
            colors={[colors.primary, colors.primaryHover]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              paddingVertical: 11.5,
              paddingHorizontal: 14,
            }}
          >
            <Plus size={17} color="#ffffff" strokeWidth={2.5} />
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 13.5,
                letterSpacing: -0.15,
                color: "#ffffff",
              }}
            >
              {t("addTransaction")}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>

      {/* Grouped navigation links */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 16, gap: 18 }}
      >
        {groups.map((group) => (
          <View key={group.titleKey} style={{ gap: 3 }}>
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 10.5,
                letterSpacing: 0.8,
                color: colors.subtleText,
                textTransform: "uppercase",
                paddingHorizontal: 12,
                marginBottom: 4,
              }}
            >
              {t(group.titleKey)}
            </Text>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Pressable
                  key={item.labelKey}
                  onPress={() => handleNavigate(item.href)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 11,
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: RADII.md,
                    backgroundColor: active
                      ? colors.primarySoft
                      : pressed
                        ? colors.muted
                        : "transparent",
                    position: "relative",
                  })}
                >
                  {active ? (
                    <View
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 9,
                        bottom: 9,
                        width: 3,
                        borderTopRightRadius: 3,
                        borderBottomRightRadius: 3,
                        backgroundColor: colors.primary,
                      }}
                    />
                  ) : null}
                  <View
                    style={{
                      width: 22,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon
                      size={18}
                      color={active ? colors.primarySoftFg : colors.mutedForeground}
                      strokeWidth={active ? 2.2 : 1.85}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: active ? FONT.semibold : FONT.medium,
                      fontSize: 13.5,
                      letterSpacing: -0.15,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {/* Footer: theme toggle + profile card + sign out */}
      <View
        style={{
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          paddingHorizontal: 14,
          paddingTop: 12,
          gap: 10,
        }}
      >
        {/* Compact Language switcher (EN / हिन्दी / मराठी) */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: colors.muted,
            borderRadius: RADII.md,
            padding: 3,
            gap: 3,
          }}
        >
          {LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <Pressable
                key={lang.code}
                onPress={() => setLanguage(lang.code)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingVertical: 6.5,
                  borderRadius: RADII.sm,
                  backgroundColor: active ? colors.card : "transparent",
                  boxShadow: active ? colors.cardShadow : undefined,
                }}
              >
                <Text
                  style={{
                    fontFamily: active ? FONT.semibold : FONT.medium,
                    fontSize: 11.5,
                    color: active ? colors.foreground : colors.subtleText,
                  }}
                >
                  {lang.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Compact Light / Dark pill switcher */}
        <View
          style={{
            flexDirection: "row",
            backgroundColor: colors.muted,
            borderRadius: RADII.md,
            padding: 3,
            gap: 3,
          }}
        >
          <Pressable
            onPress={() => setThemeMode("light")}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 7,
              borderRadius: RADII.sm,
              backgroundColor: !isDark ? colors.card : "transparent",
              boxShadow: !isDark ? colors.cardShadow : undefined,
            }}
          >
            <Sun
              size={14}
              color={!isDark ? colors.foreground : colors.subtleText}
            />
            <Text
              style={{
                fontFamily: !isDark ? FONT.semibold : FONT.medium,
                fontSize: 12,
                color: !isDark ? colors.foreground : colors.subtleText,
              }}
            >
              {t("light")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setThemeMode("dark")}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              paddingVertical: 7,
              borderRadius: RADII.sm,
              backgroundColor: isDark ? colors.card : "transparent",
              boxShadow: isDark ? colors.cardShadow : undefined,
            }}
          >
            <Moon
              size={14}
              color={isDark ? colors.foreground : colors.subtleText}
            />
            <Text
              style={{
                fontFamily: isDark ? FONT.semibold : FONT.medium,
                fontSize: 12,
                color: isDark ? colors.foreground : colors.subtleText,
              }}
            >
              {t("dark")}
            </Text>
          </Pressable>
        </View>

        {/* User profile badge */}
        <Pressable
          onPress={() => handleNavigate("/settings")}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            padding: 9,
            borderRadius: RADII.md,
            backgroundColor: pressed ? colors.border : colors.background,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: colors.border,
          })}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              backgroundColor: colors.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 12.5,
                color: "#ffffff",
              }}
            >
              {initials || "U"}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: FONT.semibold,
                fontSize: 13,
                color: colors.foreground,
              }}
            >
              {fullName}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: FONT.regular,
                fontSize: 11.5,
                color: colors.subtleText,
              }}
            >
              {user?.email ?? ""}
            </Text>
          </View>
        </Pressable>

        {/* Sign out */}
        <Pressable
          onPress={() => {
            onClose?.();
            void signOut();
          }}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 9,
            paddingVertical: 9,
            paddingHorizontal: 12,
            borderRadius: RADII.md,
            backgroundColor: pressed ? colors.expenseSoft : "transparent",
          })}
        >
          <LogOut size={16} color={colors.expense} />
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 13,
              color: colors.expense,
            }}
          >
            {t("signOut")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Animated slide-in left drawer for phone / narrow screens.
 */
export function SidebarDrawer() {
  const { drawerOpen, closeDrawer, isWideLayout } = useNav();
  const { colors } = useAuth();
  const [rendered, setRendered] = useState(drawerOpen);
  const progress = useRef(new Animated.Value(drawerOpen ? 1 : 0)).current;

  useEffect(() => {
    if (isWideLayout && drawerOpen) {
      closeDrawer();
      return;
    }

    if (drawerOpen) {
      setRendered(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }).start();
    } else if (rendered) {
      Animated.timing(progress, {
        toValue: 0,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [drawerOpen, isWideLayout, closeDrawer, progress, rendered]);

  if (!rendered || isWideLayout) return null;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-SIDEBAR_WIDTH - 24, 0],
  });

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      onRequestClose={closeDrawer}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.overlay, opacity: progress },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeDrawer}
            accessibilityLabel="Close navigation menu"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawer,
            {
              width: SIDEBAR_WIDTH,
              transform: [{ translateX }],
              boxShadow: "8px 0 32px rgba(16, 24, 40, 0.22)",
            },
          ]}
        >
          <SidebarContent onClose={closeDrawer} />
        </Animated.View>
      </View>
    </Modal>
  );
}

/**
 * Crisp hamburger trigger shown in headers on narrow screens only.
 */
export function SidebarMenuButton({ style }: { style?: object }) {
  const { openDrawer, isWideLayout } = useNav();
  const { colors } = useAuth();

  if (isWideLayout) return null;

  return (
    <Pressable
      onPress={() => {
        if (process.env.EXPO_OS === "ios") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        openDrawer();
      }}
      accessibilityRole="button"
      accessibilityLabel="Open navigation menu"
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: 38,
          height: 38,
          borderRadius: RADII.full,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.68 : 1,
        },
        style,
      ]}
    >
      <Menu size={18} color={colors.foreground} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
  },
  drawer: {
    height: "100%",
    maxWidth: "84%",
  },
});
