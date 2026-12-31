import React, { useEffect } from "react";
import { Alert, AppState, Text, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Updates from "expo-updates";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from "@expo-google-fonts/inter";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Wallet } from "lucide-react-native";
import { AuthProvider, useAuth } from "@/providers/auth-provider";
import { LanguageProvider } from "@/providers/language-provider";
import { NavProvider, useNav } from "@/providers/nav-provider";
import { isSupabaseConfigured } from "@/lib/supabase";
import { FONT } from "@/constants/theme";
import { LoadingState } from "@/components/primitives";
import { FloatingAssistant } from "@/components/floating-assistant";
import {
  SIDEBAR_WIDTH,
  SidebarContent,
  SidebarDrawer,
} from "@/components/sidebar-drawer";
import { TransactionSheet } from "@/components/transaction-sheet";

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, needsMfa, loading, isDark, colors, refreshData } = useAuth();
  const { isWideLayout, addTxOpen, closeAddTx } = useNav();
  const segments = useSegments();
  const router = useRouter();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  const ready = (fontsLoaded || Boolean(fontError)) && !loading;

  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  // Automatically check and apply EAS OTA updates on launch and resume
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    let checking = false;
    const checkOta = async () => {
      if (checking) return;
      checking = true;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) {
          await Updates.fetchUpdateAsync();
          Alert.alert(
            "Update Ready",
            "A new version of SpendFlow has been downloaded. Restart now to apply it?",
            [
              { text: "Later", style: "cancel" },
              {
                text: "Update now",
                onPress: () => void Updates.reloadAsync(),
              },
            ]
          );
        }
      } catch {
        // Silent fail when offline or temporarily unreachable
      } finally {
        checking = false;
      }
    };

    void checkOta();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkOta();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!ready || !isSupabaseConfigured) return;

    const firstSegment = segments[0] as string | undefined;
    const inAuth = firstSegment === "(auth)";
    const currentScreen = (segments as string[])[1];

    if (!session) {
      if (!inAuth) {
        router.replace("/(auth)/login");
      }
      return;
    }

    if (needsMfa) {
      if (!(inAuth && currentScreen === "mfa-verify")) {
        router.replace("/(auth)/mfa-verify");
      }
      return;
    }

    if (inAuth && currentScreen !== "reset-password") {
      router.replace("/(tabs)");
    }
  }, [session, needsMfa, ready, segments, router]);

  if (!isSupabaseConfigured) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          gap: 12,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: colors.primary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Wallet size={24} color="#ffffff" />
        </View>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 21,
            letterSpacing: -0.4,
            color: colors.foreground,
          }}
        >
          Configure SpendFlow Mobile
        </Text>
        <Text
          selectable
          style={{
            fontFamily: FONT.regular,
            fontSize: 14,
            color: colors.mutedForeground,
            textAlign: "center",
            lineHeight: 20,
            maxWidth: 360,
          }}
        >
          Copy mobile/.env.example to mobile/.env and set your Supabase URL,
          publishable key, and API URL, then restart Expo.
        </Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading SpendFlow..." />
      </View>
    );
  }

  const firstSegment = segments[0] as string | undefined;
  const isSignedInShell = Boolean(
    session && !needsMfa && firstSegment !== "(auth)"
  );
  const showPersistentSidebar = isSignedInShell && isWideLayout;
  const showFloatingAssistant =
    isSignedInShell && firstSegment !== "assistant";

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View
        style={{
          flex: 1,
          flexDirection: showPersistentSidebar ? "row" : "column",
          backgroundColor: colors.background,
        }}
      >
        {showPersistentSidebar ? (
          <View style={{ width: SIDEBAR_WIDTH, height: "100%" }}>
            <SidebarContent persistent />
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.sidebar },
              headerTintColor: colors.foreground,
              headerTitleStyle: {
                fontFamily: FONT.semibold,
                fontSize: 16.5,
              },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
              headerBackButtonDisplayMode: "minimal",
            }}
          >
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="calendar" options={{ title: "Calendar" }} />
            <Stack.Screen name="recurring" options={{ title: "Recurring" }} />
            <Stack.Screen
              name="reports"
              options={{ title: "Reports & Insights" }}
            />
            <Stack.Screen name="categories" options={{ title: "Categories" }} />
            <Stack.Screen name="settings" options={{ title: "Settings" }} />
            <Stack.Screen
              name="assistant"
              options={{
                title: "SpendFlow AI",
                presentation: "modal",
              }}
            />
            <Stack.Screen name="admin/index" options={{ title: "Super Admin" }} />
            <Stack.Screen
              name="admin/audit-logs"
              options={{ title: "Audit Logs" }}
            />
          </Stack>
        </View>
      </View>
      {isSignedInShell ? (
        <>
          <SidebarDrawer />
          <TransactionSheet
            visible={addTxOpen}
            onClose={closeAddTx}
            onSaved={() => {
              closeAddTx();
              void refreshData();
            }}
          />
        </>
      ) : null}
      {showFloatingAssistant ? (
        <FloatingAssistant inTabs={firstSegment === "(tabs)"} />
      ) : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <LanguageProvider>
            <NavProvider>
              <RootNavigator />
            </NavProvider>
          </LanguageProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
