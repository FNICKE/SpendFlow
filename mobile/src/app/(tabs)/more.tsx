import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  BarChart3,
  Calendar,
  ChevronRight,
  LogOut,
  Moon,
  Repeat,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tags,
} from "lucide-react-native";
import { useAuth } from "@/providers/auth-provider";
import { useLanguage } from "@/providers/language-provider";
import { LANGUAGES } from "@/lib/i18n";
import { FONT, RADII } from "@/constants/theme";
import { Button, Card, CenteredColumn, Divider } from "@/components/primitives";

function MenuRow({
  icon,
  label,
  subtitle,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  onPress: () => void;
}) {
  const { colors } = useAuth();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 13,
        paddingHorizontal: 16,
        backgroundColor: pressed ? colors.muted : "transparent",
      })}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 11,
          backgroundColor: colors.primarySoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text
          style={{
            fontFamily: FONT.semibold,
            fontSize: 14,
            color: colors.foreground,
          }}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text
            style={{
              fontFamily: FONT.regular,
              fontSize: 12,
              color: colors.subtleText,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={17} color={colors.subtleText} />
    </Pressable>
  );
}

export default function MoreScreen() {
  const { user, profile, isSuperAdmin, isDark, setThemeMode, colors, signOut } =
    useAuth();
  const { language, setLanguage, t } = useLanguage();
  const router = useRouter();
  const fullName = profile?.full_name || user?.email?.split("@")[0] || "User";
  const initials = fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      <CenteredColumn style={{ gap: 16 }}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: RADII.md,
              backgroundColor: colors.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: "#ffffff",
                fontFamily: FONT.bold,
                fontSize: 16,
              }}
            >
              {initials || "U"}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 16,
                letterSpacing: -0.25,
                color: colors.foreground,
              }}
            >
              {fullName}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: FONT.regular,
                fontSize: 12.5,
                color: colors.subtleText,
              }}
            >
              {user?.email ?? ""}
            </Text>
          </View>
        </Card>

        <Card padded={false}>
          <MenuRow
            icon={<Calendar size={17} color={colors.primarySoftFg} />}
            label="Calendar"
            subtitle="Daily & monthly transaction timeline"
            onPress={() => router.push("/calendar")}
          />
          <Divider inset={64} />
          <MenuRow
            icon={<Sparkles size={17} color={colors.primarySoftFg} />}
            label="SpendFlow AI Assistant"
            subtitle="Private insights about your finances"
            onPress={() => router.push("/assistant")}
          />
          <Divider inset={64} />
          <MenuRow
            icon={<Repeat size={17} color={colors.primarySoftFg} />}
            label="Recurring & Subscriptions"
            subtitle="Schedule and post repeating bills"
            onPress={() => router.push("/recurring")}
          />
          <Divider inset={64} />
          <MenuRow
            icon={<BarChart3 size={17} color={colors.primarySoftFg} />}
            label="Reports & Insights"
            subtitle="12-month savings & top categories"
            onPress={() => router.push("/reports")}
          />
          <Divider inset={64} />
          <MenuRow
            icon={<Tags size={17} color={colors.primarySoftFg} />}
            label="Categories"
            subtitle="Customize colors, icons & groups"
            onPress={() => router.push("/categories")}
          />
          <Divider inset={64} />
          <MenuRow
            icon={<Settings size={17} color={colors.primarySoftFg} />}
            label="Settings"
            subtitle="Currency, cycle day, password & 2FA"
            onPress={() => router.push("/settings")}
          />
        </Card>

        {isSuperAdmin ? (
          <Card padded={false}>
            <MenuRow
              icon={<ShieldCheck size={17} color={colors.primarySoftFg} />}
              label="Super Admin Console"
              subtitle="Read-all users, accounts & budgets"
              onPress={() => router.push("/admin")}
            />
            <Divider inset={64} />
            <MenuRow
              icon={<Activity size={17} color={colors.primarySoftFg} />}
              label="Audit Logs"
              subtitle="Auth history & data changes"
              onPress={() => router.push("/admin/audit-logs")}
            />
          </Card>
        ) : null}

        <Card
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 12,
          }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              backgroundColor: colors.muted,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {isDark ? (
              <Sun size={17} color={colors.foreground} />
            ) : (
              <Moon size={17} color={colors.foreground} />
            )}
          </View>
          <Text
            style={{
              flex: 1,
              fontFamily: FONT.semibold,
              fontSize: 14,
              color: colors.foreground,
            }}
          >
            {isDark ? "Dark mode" : "Light mode"}
          </Text>
          <Button
            size="sm"
            variant="outline"
            title={isDark ? "Switch light" : "Switch dark"}
            onPress={() => setThemeMode(isDark ? "light" : "dark")}
          />
        </Card>

        <Card style={{ gap: 10 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 13.5,
              color: colors.foreground,
            }}
          >
            {t("language")}
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {LANGUAGES.map((lang) => {
              const active = language === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => setLanguage(lang.code)}
                  style={{
                    flex: 1,
                    paddingVertical: 9,
                    borderRadius: RADII.md,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.background,
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: active ? FONT.bold : FONT.medium,
                      fontSize: 12.5,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {lang.nativeLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Button
          title={t("signOut")}
          variant="outline"
          size="lg"
          icon={<LogOut size={16} color={colors.expense} />}
          onPress={() => void signOut()}
        />
      </CenteredColumn>
    </ScrollView>
  );
}
