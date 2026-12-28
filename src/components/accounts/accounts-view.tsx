"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Banknote,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  createAccount,
  deleteAccount,
  updateAccount,
} from "@/actions/accounts";
import { ACCOUNT_TYPES } from "@/lib/constants";
import type { Account, AccountType, CurrencyCode } from "@/lib/types";
import { cn, formatCurrency } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
} from "@/components/ui/primitives";

export interface AccountWithBalance extends Account {
  current_balance: number;
  transaction_count: number;
}

const ACCOUNT_ICON: Record<AccountType, typeof Landmark> = {
  bank: Landmark,
  cash: Banknote,
  credit_card: CreditCard,
  wallet: Smartphone,
};

export function AccountsView({
  accounts,
  currency,
}: {
  accounts: AccountWithBalance[];
  currency: CurrencyCode;
}) {
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [openingBalance, setOpeningBalance] = useState("0");

  const totalNetWorth = accounts.reduce(
    (sum, acc) => sum + acc.current_balance,
    0
  );

  const openCreate = () => {
    setEditing(null);
    setName("");
    setType("bank");
    setOpeningBalance("0");
    setModalOpen(true);
  };

  const openEdit = (acc: AccountWithBalance) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setOpeningBalance(String(acc.opening_balance));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const result = editing
        ? await updateAccount(editing.id, {
            name,
            type,
            opening_balance: openingBalance,
          })
        : await createAccount({
            name,
            type,
            opening_balance: openingBalance,
          });

      if (!result.success) {
        toast.error(result.error ?? "Failed to save account.");
        return;
      }
      toast.success(editing ? "Account updated." : "Account created.");
      setModalOpen(false);
    });
  };

  const handleDelete = (acc: AccountWithBalance) => {
    if (!window.confirm(`Delete account "${acc.name}"?`)) return;
    startTransition(async () => {
      const result = await deleteAccount(acc.id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete account.");
        return;
      }
      toast.success("Account deleted.");
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Accounts &amp; Wallets
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Track live balances across your banks, cash, cards, and wallets.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add account
        </Button>
      </div>

      {accounts.length > 0 && (
        <Card className="bg-gradient-to-br from-indigo-600 to-indigo-700 p-6 text-white border-0">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-100">
            Total Balance Across All Accounts
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
            {formatCurrency(totalNetWorth, currency)}
          </p>
          <p className="mt-1 text-xs text-indigo-100/80">
            Calculated from opening balances plus all recorded income and expenses.
          </p>
        </Card>
      )}

      {accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No accounts yet"
          description="Create your first bank account, cash wallet, or credit card."
          action={
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Add first account
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const Icon = ACCOUNT_ICON[acc.type] ?? Wallet;
            const typeLabel =
              ACCOUNT_TYPES.find((t) => t.value === acc.type)?.label ?? acc.type;

            return (
              <Card key={acc.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {acc.name}
                      </p>
                      <Badge className="mt-0.5">{typeLabel}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(acc)}
                      aria-label="Edit account"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-rose-600"
                      disabled={isPending}
                      onClick={() => handleDelete(acc)}
                      aria-label="Delete account"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Current balance
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-xl font-bold tabular-nums",
                      acc.current_balance >= 0
                        ? "text-slate-900 dark:text-white"
                        : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {formatCurrency(acc.current_balance, currency)}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Opening: {formatCurrency(Number(acc.opening_balance), currency)}{" "}
                    &middot; {acc.transaction_count}{" "}
                    {acc.transaction_count === 1 ? "tx" : "txs"}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit account" : "Add account"}
        description="Configure an account or wallet to track transactions."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="acc-name">Account name</Label>
            <Input
              id="acc-name"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., HDFC Savings"
            />
          </div>

          <div>
            <Label htmlFor="acc-type">Account type</Label>
            <Select
              id="acc-type"
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="acc-balance">Opening balance ({currency})</Label>
            <Input
              id="acc-balance"
              type="number"
              step="0.01"
              required
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              {editing ? "Save changes" : "Create account"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
