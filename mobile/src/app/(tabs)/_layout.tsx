import React from "react";
import { StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { useAuth } from "@/providers/auth-provider";
import { useNav } from "@/providers/nav-provider";
import { FONT } from "@/constants/theme";
import { CustomTabBar } from "@/components/custom-tab-bar";
import { SidebarMenuButton } from "@/components/sidebar-drawer";

export default function TabsLayout() {
  const { colors } = useAuth();
  const { isWideLayout } = useNav();

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.sidebar,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
        headerTintColor: colors.foreground,
        headerTitleStyle: {
          fontFamily: FONT.bold,
          fontSize: 18,
          letterSpacing: -0.35,
        },
        headerShadowVisible: false,
        headerLeft: isWideLayout
          ? undefined
          : () => <SidebarMenuButton style={{ marginLeft: 14, marginRight: 4 }} />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Overview",
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: "Transactions",
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: "Budgets",
        }}
      />
      <Tabs.Screen
        name="accounts"
        options={{
          title: "Accounts",
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: "More",
        }}
      />
    </Tabs>
  );
}
