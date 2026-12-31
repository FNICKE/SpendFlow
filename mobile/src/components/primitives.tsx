import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useAuth } from "@/providers/auth-provider";
import { FONT, MAX_APP_WIDTH, RADII, TYPE } from "@/constants/theme";
import { shiftMonthKey } from "@/lib/format";

/**
 * Typography wrapper using bundled Inter font weights — never mix `fontWeight`
 * with custom `fontFamily` on native.
 */
export function AppText({
  variant = "body",
  color,
  style,
  ...props
}: TextProps & {
  variant?: keyof typeof TYPE;
  color?: string;
}) {
  const { colors } = useAuth();
  return (
    <Text
      style={[
        TYPE[variant],
        { color: color ?? colors.foreground },
        style,
      ]}
      {...props}
    />
  );
}

/**
 * Keeps mobile screens crisp on phones AND prevents edge-to-edge stretching
 * when previewed on wide desktop browsers (`http://localhost:8082`).
 */
export function CenteredColumn({
  children,
  maxWidth = MAX_APP_WIDTH,
  style,
}: {
  children: React.ReactNode;
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          width: "100%",
          maxWidth,
          alignSelf: "center",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Card({
  children,
  padded = true,
  style,
}: {
  children: React.ReactNode;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAuth();
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: RADII.lg,
          borderCurve: "continuous",
          padding: padded ? 16 : 0,
          overflow: padded ? "visible" : "hidden",
          boxShadow: colors.cardShadow,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: colors.border,
        marginLeft: inset,
      }}
    />
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 2,
      }}
    >
      <Text
        style={{
          fontFamily: FONT.bold,
          fontSize: 15,
          letterSpacing: -0.25,
          color: colors.foreground,
        }}
      >
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.primary,
            }}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function HeroCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAuth();
  return (
    <LinearGradient
      colors={colors.heroGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        {
          borderRadius: RADII.xl,
          borderCurve: "continuous",
          padding: 20,
          overflow: "hidden",
          position: "relative",
          boxShadow: "0 14px 32px -10px rgba(45, 83, 245, 0.45)",
        },
        style,
      ]}
    >
      {/* Subtle architectural rings for depth — never loud */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          right: -46,
          top: -54,
          width: 170,
          height: 170,
          borderRadius: 85,
          borderWidth: 1,
          borderColor: "rgba(255, 255, 255, 0.14)",
          backgroundColor: "rgba(255, 255, 255, 0.05)",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          right: -24,
          bottom: -68,
          width: 130,
          height: 130,
          borderRadius: 65,
          backgroundColor: "rgba(255, 255, 255, 0.05)",
        }}
      />
      {children}
    </LinearGradient>
  );
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAuth();
  const isDisabled = disabled || loading;

  const bg =
    variant === "primary"
      ? colors.primary
      : variant === "danger"
        ? colors.expense
        : variant === "secondary"
          ? colors.muted
          : variant === "outline"
            ? colors.card
            : "transparent";

  const fg =
    variant === "primary" || variant === "danger"
      ? "#ffffff"
      : variant === "ghost"
        ? colors.mutedForeground
        : colors.foreground;

  const borderWidth = variant === "outline" ? 1 : 0;
  const height = size === "sm" ? 36 : size === "lg" ? 48 : 42;
  const fontSize = size === "sm" ? 12.5 : 14;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        {
          height,
          paddingHorizontal: size === "sm" ? 12 : 16,
          borderRadius: size === "lg" ? RADII.md + 2 : RADII.md,
          borderCurve: "continuous",
          backgroundColor: bg,
          borderColor: colors.border,
          borderWidth,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          opacity: isDisabled ? 0.48 : pressed ? 0.84 : 1,
          boxShadow:
            variant === "primary" && !isDisabled
              ? "0 4px 12px rgba(51, 92, 255, 0.25)"
              : undefined,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        icon ?? null
      )}
      <Text
        style={{
          color: fg,
          fontSize,
          fontFamily: FONT.semibold,
          letterSpacing: -0.1,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function InputField({
  label,
  error,
  rightAccessory,
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string | null;
  rightAccessory?: React.ReactNode;
}) {
  const { colors } = useAuth();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text
          style={{
            fontFamily: FONT.semibold,
            fontSize: 12.5,
            color: colors.foreground,
            letterSpacing: -0.05,
          }}
        >
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: props.editable === false ? colors.muted : colors.card,
          borderWidth: 1,
          borderColor: error
            ? colors.expense
            : focused
              ? colors.primary
              : colors.border,
          borderRadius: RADII.md,
          borderCurve: "continuous",
          minHeight: 46,
          paddingHorizontal: 13,
          boxShadow: focused
            ? `0 0 0 3px ${colors.primarySoft}`
            : undefined,
        }}
      >
        <TextInput
          placeholderTextColor={colors.subtleText}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              color: colors.foreground,
              fontFamily: FONT.medium,
              fontSize: 14,
              paddingVertical: 11,
            },
            style,
          ]}
          {...props}
        />
        {rightAccessory}
      </View>
      {error ? (
        <Text
          style={{
            fontFamily: FONT.medium,
            fontSize: 12,
            color: colors.expense,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Badge({
  label,
  variant = "neutral",
}: {
  label: string;
  variant?: "neutral" | "primary" | "income" | "expense" | "warning";
}) {
  const { colors } = useAuth();
  const bg =
    variant === "primary"
      ? colors.primarySoft
      : variant === "income"
        ? colors.incomeSoft
        : variant === "expense"
          ? colors.expenseSoft
          : variant === "warning"
            ? colors.warningSoft
            : colors.muted;
  const fg =
    variant === "primary"
      ? colors.primarySoftFg
      : variant === "income"
        ? colors.income
        : variant === "expense"
          ? colors.expense
          : variant === "warning"
            ? colors.warning
            : colors.mutedForeground;

  return (
    <View
      style={{
        backgroundColor: bg,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: RADII.full,
        alignSelf: "flex-start",
      }}
    >
      <Text
        style={{
          fontFamily: FONT.semibold,
          fontSize: 10.5,
          letterSpacing: 0.1,
          color: fg,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function ProgressBar({
  percent,
  color,
  height = 8,
}: {
  percent: number;
  color: string;
  height?: number;
}) {
  const { colors } = useAuth();
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View
      style={{
        height,
        borderRadius: RADII.full,
        backgroundColor: colors.muted,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: "100%",
          width: `${clamped}%`,
          borderRadius: RADII.full,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; activeColor?: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: colors.muted,
        borderRadius: RADII.md,
        borderCurve: "continuous",
        padding: 3,
        gap: 3,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={{
              flex: 1,
              height: 34,
              borderRadius: RADII.sm,
              backgroundColor: active ? colors.card : "transparent",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: active ? "0 1px 2px rgba(16,24,40,0.06)" : undefined,
            }}
          >
            <Text
              style={{
                fontFamily: active ? FONT.semibold : FONT.medium,
                fontSize: 12.5,
                letterSpacing: -0.1,
                color: active
                  ? (opt.activeColor ?? colors.foreground)
                  : colors.mutedForeground,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MonthSwitcherBar({
  monthKey,
  label,
  onChange,
}: {
  monthKey: string;
  label: string;
  onChange: (nextKey: string) => void;
}) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: colors.card,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: RADII.md,
        borderCurve: "continuous",
        paddingHorizontal: 6,
        height: 40,
        boxShadow: colors.cardShadow,
      }}
    >
      <Pressable
        onPress={() => onChange(shiftMonthKey(monthKey, -1))}
        hitSlop={8}
        accessibilityLabel="Previous month"
        style={({ pressed }) => ({
          width: 32,
          height: 32,
          borderRadius: RADII.sm,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.5 : 1,
        })}
      >
        <ChevronLeft size={17} color={colors.foreground} />
      </Pressable>
      <Text
        style={{
          fontFamily: FONT.semibold,
          fontSize: 13,
          letterSpacing: -0.15,
          color: colors.foreground,
          flexShrink: 1,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Pressable
        onPress={() => onChange(shiftMonthKey(monthKey, 1))}
        hitSlop={8}
        accessibilityLabel="Next month"
        style={({ pressed }) => ({
          width: 32,
          height: 32,
          borderRadius: RADII.sm,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.5 : 1,
        })}
      >
        <ChevronRight size={17} color={colors.foreground} />
      </Pressable>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 28,
        paddingHorizontal: 20,
        borderRadius: RADII.lg,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: colors.borderStrong,
        backgroundColor: colors.muted,
        gap: 6,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: RADII.md,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 4,
        }}
      >
        {icon}
      </View>
      <Text
        style={{
          fontFamily: FONT.semibold,
          fontSize: 14,
          color: colors.foreground,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          fontFamily: FONT.regular,
          fontSize: 12.5,
          color: colors.mutedForeground,
          textAlign: "center",
          lineHeight: 18,
        }}
      >
        {description}
      </Text>
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
        gap: 10,
      }}
    >
      <ActivityIndicator size="small" color={colors.primary} />
      <Text
        style={{
          fontFamily: FONT.medium,
          fontSize: 13,
          color: colors.mutedForeground,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  const { colors } = useAuth();
  return (
    <View
      style={{
        backgroundColor: colors.expenseSoft,
        borderRadius: RADII.md,
        borderWidth: 1,
        borderColor: "rgba(200, 30, 44, 0.16)",
        paddingVertical: 10,
        paddingHorizontal: 12,
      }}
    >
      <Text
        selectable
        style={{
          fontFamily: FONT.medium,
          fontSize: 12.5,
          color: colors.expense,
        }}
      >
        {message}
      </Text>
    </View>
  );
}

export function ModalSheet({
  visible,
  onClose,
  title,
  description,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const { colors } = useAuth();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.modalBackdrop}
      >
        <Pressable
          style={[styles.modalScrim, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderCurve: "continuous",
            maxHeight: "90%",
            width: "100%",
            maxWidth: MAX_APP_WIDTH + 20,
            alignSelf: "center",
            borderColor: colors.border,
            borderWidth: 1,
            borderBottomWidth: 0,
          }}
        >
          {/* Native sheet grabber handle */}
          <View
            style={{
              alignItems: "center",
              paddingTop: 10,
              paddingBottom: 4,
            }}
          >
            <View
              style={{
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.borderStrong,
              }}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: 14,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors.border,
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 17,
                  letterSpacing: -0.3,
                  color: colors.foreground,
                }}
              >
                {title}
              </Text>
              {description ? (
                <Text
                  style={{
                    fontFamily: FONT.regular,
                    fontSize: 12.5,
                    color: colors.mutedForeground,
                    marginTop: 2,
                  }}
                >
                  {description}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityLabel="Close"
              style={{
                width: 32,
                height: 32,
                borderRadius: RADII.full,
                backgroundColor: colors.muted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color={colors.foreground} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 34 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalScrim: {
    ...StyleSheet.absoluteFill,
  },
});
