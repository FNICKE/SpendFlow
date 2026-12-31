import type { AccountType, CurrencyCode, RecurringFrequency } from "@/types";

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

export const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export const CATEGORY_COLORS = [
  "#335cff",
  "#6366f1",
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

export const AUDIT_ENTITY_OPTIONS = [
  { value: "auth_users", label: "Auth / Login" },
  { value: "profiles", label: "Profiles" },
  { value: "transactions", label: "Transactions" },
  { value: "accounts", label: "Accounts" },
  { value: "budgets", label: "Budgets" },
  { value: "categories", label: "Categories" },
  { value: "recurring_transactions", label: "Recurring" },
  { value: "transfers", label: "Transfers" },
];

export const AUDIT_ACTION_OPTIONS = [
  { value: "SIGN_UP", label: "Signed up" },
  { value: "SIGN_IN", label: "Signed in" },
  { value: "EMAIL_CONFIRMED", label: "Email verified" },
  { value: "PASSWORD_CHANGE", label: "Password changed" },
  { value: "AUTH_UPDATE", label: "Auth updated" },
  { value: "INSERT", label: "Created" },
  { value: "UPDATE", label: "Updated" },
  { value: "DELETE", label: "Deleted" },
];
