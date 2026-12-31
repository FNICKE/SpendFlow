/**
 * SpendFlow AlignUI Design System — single visual source of truth.
 * Exact light/dark tokens mirrored from web `src/app/globals.css`, paired with
 * bundled Inter font weights and disciplined optical spacing/letter-spacing.
 */

export interface SpendFlowPalette {
  mode: "light" | "dark";
  background: string;
  foreground: string;
  card: string;
  sidebar: string;
  muted: string;
  mutedForeground: string;
  subtleText: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryHover: string;
  primaryForeground: string;
  primarySoft: string;
  primarySoftFg: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  heroGradient: readonly [string, string, string];
  heroMutedText: string;
  heroSubText: string;
  chartGrid: string;
  chartTick: string;
  chartIncome: string;
  chartExpense: string;
  chartSavings: string;
  overlay: string;
  cardShadow: string;
  raisedShadow: string;
}

export const LIGHT_COLORS: SpendFlowPalette = {
  mode: "light",
  background: "#f6f7f9",
  foreground: "#111318",
  card: "#ffffff",
  sidebar: "#ffffff",
  muted: "#f2f4f7",
  mutedForeground: "#5c6270",
  subtleText: "#8a919e",
  border: "#e8eaef",
  borderStrong: "#d0d5dd",
  primary: "#335cff",
  primaryHover: "#2547d0",
  primaryForeground: "#ffffff",
  primarySoft: "#ebf1ff",
  primarySoftFg: "#2547d0",
  income: "#12804a",
  incomeSoft: "#e6f8ee",
  expense: "#c81e2c",
  expenseSoft: "#feecee",
  warning: "#c2560c",
  warningSoft: "#fff3e8",
  heroGradient: ["#2d53f5", "#1f3cc4", "#14277d"],
  heroMutedText: "#c5d6ff",
  heroSubText: "#dde6ff",
  chartGrid: "#edf0f4",
  chartTick: "#8a919e",
  chartIncome: "#18b863",
  chartExpense: "#f23c4b",
  chartSavings: "#335cff",
  overlay: "rgba(17, 19, 24, 0.45)",
  cardShadow: "0 1px 2px rgba(16, 24, 40, 0.04)",
  raisedShadow: "0 8px 24px -6px rgba(16, 24, 40, 0.12)",
};

export const DARK_COLORS: SpendFlowPalette = {
  mode: "dark",
  background: "#0d0f14",
  foreground: "#f9fafb",
  card: "#151820",
  sidebar: "#12151c",
  muted: "#1e222c",
  mutedForeground: "#9aa2b1",
  subtleText: "#6d7586",
  border: "#252a36",
  borderStrong: "#353c4c",
  primary: "#3f67ff",
  primaryHover: "#587aff",
  primaryForeground: "#ffffff",
  primarySoft: "rgba(63, 103, 255, 0.18)",
  primarySoftFg: "#8aa6ff",
  income: "#3be089",
  incomeSoft: "rgba(24, 184, 99, 0.16)",
  expense: "#ff6b78",
  expenseSoft: "rgba(242, 60, 75, 0.16)",
  warning: "#ffaa6e",
  warningSoft: "rgba(255, 145, 71, 0.16)",
  heroGradient: ["#2547d0", "#193094", "#111f61"],
  heroMutedText: "#c5d6ff",
  heroSubText: "#dde6ff",
  chartGrid: "#222733",
  chartTick: "#6d7586",
  chartIncome: "#1fc16b",
  chartExpense: "#fb4b5a",
  chartSavings: "#7a9aff",
  overlay: "rgba(0, 0, 0, 0.68)",
  cardShadow: "0 1px 0 rgba(255, 255, 255, 0.04)",
  raisedShadow: "0 12px 28px -6px rgba(0, 0, 0, 0.55)",
};

/**
 * Bundled Inter weights loaded via `@expo-google-fonts/inter`.
 * Use `fontFamily` directly (do NOT pair with `fontWeight`, which causes
 * synthetic faux-bolding or font fallback on iOS/Android).
 */
export const FONT = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extrabold: "Inter_800ExtraBold",
} as const;

export const TYPE = {
  display: {
    fontFamily: FONT.extrabold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.9,
  },
  title: {
    fontFamily: FONT.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  headline: {
    fontFamily: FONT.semibold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.25,
  },
  body: {
    fontFamily: FONT.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  bodyMedium: {
    fontFamily: FONT.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  bodyStrong: {
    fontFamily: FONT.semibold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.15,
  },
  subhead: {
    fontFamily: FONT.medium,
    fontSize: 12.5,
    lineHeight: 17,
    letterSpacing: -0.05,
  },
  caption: {
    fontFamily: FONT.medium,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 0,
  },
  eyebrow: {
    fontFamily: FONT.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
    textTransform: "uppercase" as const,
  },
} as const;

export const RADII = {
  xs: 6,
  sm: 9,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

/** Max width for centered layouts on desktop web preview & tablets */
export const MAX_APP_WIDTH = 520;
export const MAX_AUTH_WIDTH = 420;

export const Colors = {
  light: {
    text: LIGHT_COLORS.foreground,
    background: LIGHT_COLORS.background,
    backgroundElement: LIGHT_COLORS.card,
    backgroundSelected: LIGHT_COLORS.primarySoft,
    textSecondary: LIGHT_COLORS.mutedForeground,
  },
  dark: {
    text: DARK_COLORS.foreground,
    background: DARK_COLORS.background,
    backgroundElement: DARK_COLORS.card,
    backgroundSelected: DARK_COLORS.primarySoft,
    textSecondary: DARK_COLORS.mutedForeground,
  },
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
