"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Download,
  Paperclip,
  PiggyBank,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { getReceiptSignedUrl } from "@/actions/transactions";
import type { CurrencyCode, UserRole } from "@/lib/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";

export interface AdminUserSummary {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  currency: CurrencyCode;
  created_at: string;
  accountCount: number;
  budgetCount: number;
  transactionCount: number;
  totalIncome: number;
  totalExpense: number;
}

export interface AdminTransactionRow {
  id: string;
  user_id: string;
  ownerName: string;
  ownerEmail: string;
  ownerCurrency: CurrencyCode;
  transaction_date: string;
  type: "income" | "expense";
  amount: number;
  description: string | null;
  receipt_path: string | null;
  categoryName: string;
  accountName: string;
}

export interface AdminAccountRow {
  id: string;
  user_id: string;
  ownerName: string;
  ownerCurrency: CurrencyCode;
  name: string;
  type: string;
  opening_balance: number;
}

export interface AdminBudgetRow {
  id: string;
  user_id: string;
  ownerName: string;
  ownerCurrency: CurrencyCode;
  categoryName: string;
  month: string;
  amount_limit: number;
}

export function AdminView({
  users,
  transactions,
  accounts,
  budgets,
  totalTransactionCount,
  totalBudgetCount,
  displayCurrency,
}: {
  users: AdminUserSummary[];
  transactions: AdminTransactionRow[];
  accounts: AdminAccountRow[];
  budgets: AdminBudgetRow[];
  totalTransactionCount?: number;
  totalBudgetCount?: number;
  displayCurrency: CurrencyCode;
}) {
  const [tab, setTab] = useState<"users" | "transactions" | "accounts" | "budgets">("users");
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  // Group income/expense totals by currency so INR + USD + EUR are never mixed.
  const totalsByCurrency = useMemo(() => {
    const map = new Map<CurrencyCode, { income: number; expense: number }>();
    for (const u of users) {
      const cur = u.currency || displayCurrency;
      const entry = map.get(cur) ?? { income: 0, expense: 0 };
      entry.income += u.totalIncome;
      entry.expense += u.totalExpense;
      map.set(cur, entry);
    }
    return Array.from(map.entries());
  }, [users, displayCurrency]);

  const formatMultiCurrency = (field: "income" | "expense") => {
    const nonZero = totalsByCurrency.filter(([, v]) => v[field] > 0);
    if (nonZero.length === 0) return formatCurrency(0, displayCurrency);
    return nonZero.map(([cur, v]) => formatCurrency(v[field], cur)).join(" · ");
  };

  const normalizedSearch = search.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    if (!normalizedSearch) return users;
    return users.filter(
      (u) =>
        (u.full_name ?? "").toLowerCase().includes(normalizedSearch) ||
        (u.email ?? "").toLowerCase().includes(normalizedSearch) ||
        u.role.toLowerCase().includes(normalizedSearch)
    );
  }, [users, normalizedSearch]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (selectedUserId && tx.user_id !== selectedUserId) return false;
      if (!normalizedSearch) return true;
      return (
        tx.ownerName.toLowerCase().includes(normalizedSearch) ||
        tx.ownerEmail.toLowerCase().includes(normalizedSearch) ||
        (tx.description ?? "").toLowerCase().includes(normalizedSearch) ||
        tx.categoryName.toLowerCase().includes(normalizedSearch) ||
        tx.accountName.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [transactions, selectedUserId, normalizedSearch]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      if (selectedUserId && acc.user_id !== selectedUserId) return false;
      if (!normalizedSearch) return true;
      return (
        acc.ownerName.toLowerCase().includes(normalizedSearch) ||
        acc.name.toLowerCase().includes(normalizedSearch) ||
        acc.type.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [accounts, selectedUserId, normalizedSearch]);

  const filteredBudgets = useMemo(() => {
    return budgets.filter((b) => {
      if (selectedUserId && b.user_id !== selectedUserId) return false;
      if (!normalizedSearch) return true;
      return (
        b.ownerName.toLowerCase().includes(normalizedSearch) ||
        b.categoryName.toLowerCase().includes(normalizedSearch) ||
        b.month.includes(normalizedSearch)
      );
    });
  }, [budgets, selectedUserId, normalizedSearch]);

  const handleOpenReceipt = async (receiptPath: string) => {
    const result = await getReceiptSignedUrl(receiptPath);
    if (!result.success || !result.data?.url) {
      toast.error(result.error ?? "Could not open receipt.");
      return;
    }
    window.open(result.data.url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Super Admin Console
            </h1>
            <Badge variant="primary">
              <ShieldCheck className="mr-1 h-3 w-3" />
              Read-All Access
            </Badge>
          </div>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Platform-wide visibility across every user&apos;s profiles, accounts,
            budgets, transactions, and receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/audit-logs"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted"
          >
            <Activity className="h-4 w-4 text-primary" />
            Audit Logs
          </Link>
          <a
            href="/api/transactions/export?scope=all"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            Export all CSV
          </a>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        {[
          { label: "Users", value: users.length, icon: Users },
          { label: "Accounts", value: accounts.length, icon: CreditCard },
          { label: "Budgets", value: totalBudgetCount ?? budgets.length, icon: PiggyBank },
          {
            label: "Transactions",
            value: totalTransactionCount ?? transactions.length,
            icon: ArrowLeftRight,
          },
          {
            label: "Total Income",
            value: formatMultiCurrency("income"),
            icon: ArrowUpRight,
          },
          {
            label: "Total Expenses",
            value: formatMultiCurrency("expense"),
            icon: ArrowDownRight,
          },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {label}
              </span>
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 truncate text-base font-bold text-slate-900 dark:text-white tabular-nums sm:text-lg">
              {value}
            </p>
          </Card>
        ))}
      </div>

      {/* Tabs + search + active user filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: "users", label: `Users (${users.length})` },
              {
                id: "transactions",
                label: `Transactions (${filteredTransactions.length})`,
              },
              { id: "accounts", label: `Accounts (${filteredAccounts.length})` },
              { id: "budgets", label: `Budgets (${filteredBudgets.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer",
                tab === item.id
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedUser && (
            <Badge variant="primary" className="gap-1.5 py-1">
              User: {selectedUser.full_name || selectedUser.email}
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                aria-label="Clear user filter"
                className="cursor-pointer hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users, emails, notes..."
              className="h-9 pl-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      {tab === "users" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5 text-right">Accounts</th>
                  <th className="px-5 py-3.5 text-right">Txs</th>
                  <th className="px-5 py-3.5 text-right">Income</th>
                  <th className="px-5 py-3.5 text-right">Expenses</th>
                  <th className="px-5 py-3.5">Joined</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {u.full_name || "Unnamed user"}
                      </p>
                      <p className="text-xs text-slate-500">{u.email || u.id}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={u.role === "super_admin" ? "primary" : "neutral"}
                      >
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums">
                      {u.accountCount}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums">
                      {u.transactionCount}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCurrency(u.totalIncome, u.currency)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-rose-600 dark:text-rose-400 tabular-nums">
                      {formatCurrency(u.totalExpense, u.currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                      {formatDate(u.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/audit-logs?user=${u.id}`}
                          className="inline-flex h-8 items-center rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground transition hover:bg-muted"
                        >
                          History
                        </Link>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedUserId(u.id);
                            setTab("transactions");
                          }}
                        >
                          Inspect
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Transactions Table */}
      {tab === "transactions" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Account</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-sm text-slate-400"
                    >
                      No transactions found.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {formatDate(tx.transaction_date)}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-xs font-medium text-slate-900 dark:text-white">
                          {tx.ownerName}
                        </p>
                        <p className="text-[0.6875rem] text-slate-500">
                          {tx.ownerEmail}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-800 dark:text-slate-200">
                            {tx.description || "—"}
                          </span>
                          {tx.receipt_path && (
                            <button
                              type="button"
                              onClick={() => handleOpenReceipt(tx.receipt_path!)}
                              className="inline-flex items-center gap-1 rounded-md bg-primary-soft px-1.5 py-0.5 text-[0.6875rem] font-semibold text-primary-soft-fg hover:opacity-85 cursor-pointer"
                            >
                              <Paperclip className="h-3 w-3" />
                              Receipt
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {tx.categoryName}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge>{tx.accountName}</Badge>
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-5 py-3.5 text-right font-semibold tabular-nums",
                          tx.type === "income"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatCurrency(tx.amount, tx.ownerCurrency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Accounts Table */}
      {tab === "accounts" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Account Name</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5 text-right">Opening Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-10 text-center text-sm text-slate-400"
                    >
                      No accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc) => (
                    <tr key={acc.id}>
                      <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                        {acc.ownerName}
                      </td>
                      <td className="px-5 py-3.5">{acc.name}</td>
                      <td className="px-5 py-3.5">
                        <Badge>{acc.type}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums">
                        {formatCurrency(acc.opening_balance, acc.ownerCurrency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Budgets Table */}
      {tab === "budgets" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Month</th>
                  <th className="px-5 py-3.5 text-right">Monthly Limit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredBudgets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-10 text-center text-sm text-slate-400"
                    >
                      No budgets found.
                    </td>
                  </tr>
                ) : (
                  filteredBudgets.map((b) => (
                    <tr key={b.id}>
                      <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                        {b.ownerName}
                      </td>
                      <td className="px-5 py-3.5">{b.categoryName}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {b.month.slice(0, 7)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums">
                        {formatCurrency(b.amount_limit, b.ownerCurrency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
