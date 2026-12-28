export type CurrencyCode =
  | "INR"
  | "USD"
  | "EUR"
  | "GBP"
  | "JPY"
  | "CAD"
  | "AUD";

export type AccountType = "cash" | "bank" | "credit_card" | "wallet";
export type TransactionType = "income" | "expense";

export type UserRole = "user" | "super_admin";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  currency: CurrencyCode;
  month_start_day: number;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  opening_balance: number;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  transaction_date: string;
  description: string | null;
  receipt_path: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransactionWithRelations extends Transaction {
  accounts: { id: string; name: string; type: AccountType } | null;
  categories: { id: string; name: string; color: string; icon: string; type: TransactionType } | null;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  month: string;
  amount_limit: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetWithProgress extends Budget {
  category: Category | null;
  spent: number;
  remaining: number;
  percentage: number;
}

export interface ActionResult<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}
