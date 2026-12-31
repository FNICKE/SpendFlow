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
export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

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

export interface AccountBalanceStat {
  account_id: string;
  tx_count: number;
  current_balance: number;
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
  categories: {
    id: string;
    name: string;
    color: string;
    icon: string;
    type: TransactionType;
  } | null;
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

export interface RecurringTransaction {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  description: string;
  frequency: RecurringFrequency;
  next_run_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RecurringWithRelations extends RecurringTransaction {
  accounts: { id: string; name: string; type: AccountType } | null;
  categories: {
    id: string;
    name: string;
    color: string;
    icon: string;
    type: TransactionType;
  } | null;
}

export interface Transfer {
  id: string;
  user_id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  transfer_date: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransferWithRelations extends Transfer {
  from_account: { id: string; name: string; type: AccountType } | null;
  to_account: { id: string; name: string; type: AccountType } | null;
}

export type AuditAction =
  | "INSERT"
  | "UPDATE"
  | "DELETE"
  | "SIGN_UP"
  | "SIGN_IN"
  | "EMAIL_CONFIRMED"
  | "PASSWORD_CHANGE"
  | "AUTH_UPDATE";

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  target_user_id: string | null;
  action: AuditAction;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}
