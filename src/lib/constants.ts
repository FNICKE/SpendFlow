import type { AccountType, CurrencyCode } from "./types";

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: "INR", label: "Indian Rupee (INR)", symbol: "₹" },
  { code: "USD", label: "US Dollar (USD)", symbol: "$" },
  { code: "EUR", label: "Euro (EUR)", symbol: "€" },
  { code: "GBP", label: "British Pound (GBP)", symbol: "£" },
  { code: "JPY", label: "Japanese Yen (JPY)", symbol: "¥" },
  { code: "CAD", label: "Canadian Dollar (CAD)", symbol: "CA$" },
  { code: "AUD", label: "Australian Dollar (AUD)", symbol: "A$" },
];

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "bank", label: "Bank Account" },
  { value: "cash", label: "Cash Wallet" },
  { value: "credit_card", label: "Credit Card" },
  { value: "wallet", label: "Digital Wallet / UPI" },
];

export const CATEGORY_COLORS = [
  "#6366f1",
  "#4f46e5",
  "#3b82f6",
  "#06b6d4",
  "#14b8a6",
  "#10b981",
  "#22c55e",
  "#eab308",
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
  "#64748b",
];

export const CATEGORY_ICONS = [
  "utensils",
  "shopping-cart",
  "car",
  "home",
  "zap",
  "shopping-bag",
  "heart-pulse",
  "film",
  "briefcase",
  "laptop",
  "trending-up",
  "plane",
  "graduation-cap",
  "gift",
  "coffee",
  "wallet",
  "tag",
  "plus-circle",
] as const;

export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_RECEIPT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

export const VALID_AUDIT_ACTIONS = new Set([
  "INSERT",
  "UPDATE",
  "DELETE",
  "SIGN_UP",
  "SIGN_IN",
  "EMAIL_CONFIRMED",
  "PASSWORD_CHANGE",
  "AUTH_UPDATE",
]);

export const VALID_AUDIT_ENTITIES = new Set([
  "auth_users",
  "profiles",
  "accounts",
  "categories",
  "transactions",
  "budgets",
  "recurring_transactions",
  "transfers",
]);
