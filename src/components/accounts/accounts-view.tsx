"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowRightLeft,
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
import { createTransfer, deleteTransfer } from "@/actions/transfers";
import { ACCOUNT_TYPES } from "@/lib/constants";
import type {
  Account,
  AccountType,
  CurrencyCode,
  TransferWithRelations,
} from "@/lib/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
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
  transfers,
  currency,
}: {
  accounts: AccountWithBalance[];
  transfers: TransferWithRelations[];
  currency: CurrencyCode;
}) {
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [openingBalance, setOpeningBalance] = useState("0");

  // Transfer modal state
  const [transferOpen, setTransferOpen] = useState(false);
  const [fromAccountId, setFromAccountId] = useState(accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? "");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDate, setTransferDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [transferNote, setTransferNote] = useState("");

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

  const openTransfer = () => {
    setFromAccountId(accounts[0]?.id ?? "");
    setToAccountId(accounts[1]?.id ?? "");
    setTransferAmount("");
    setTransferDate(new Date().toISOString().slice(0, 10));
    setTransferNote("");
    setTransferOpen(true);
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

  const handleTransferSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createTransfer({
        from_account_id: fromAccountId,
        to_account_id: toAccountId,
        amount: transferAmount,
        transfer_date: transferDate,
        description: transferNote,
      });
      if (!result.success) {
        toast.error(result.error ?? "Failed to record transfer.");
        return;
      }
      toast.success("Transfer recorded.");
      setTransferOpen(false);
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

  const handleDeleteTransfer = (id: string) => {
    if (!window.confirm("Delete this account transfer?")) return;
    startTransition(async () => {
      const result = await deleteTransfer(id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete transfer.");
        return;
      }
      toast.success("Transfer deleted.");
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
            Track live balances and transfer funds between accounts without skewing reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {accounts.length >= 2 && (
            <Button variant="outline" onClick={openTransfer}>
              <ArrowRightLeft className="h-4 w-4" />
              Transfer funds
            </Button>
          )}
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add account
          </Button>
        </div>
      </div>

      {accounts.length > 0 && (
        <div className="editorial-hero relative overflow-hidden rounded-2xl p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#c0d5ff]">
            Total Balance Across All Accounts
          </p>
          <p className="mt-2 break-words text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">
            {formatCurrency(totalNetWorth, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#d5e2ff]/90">
            Calculated from opening balances, income, expenses, and internal transfers.
          </p>
        </div>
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((acc) => {
            const Icon = ACCOUNT_ICON[acc.type] ?? Wallet;
            const typeLabel =
              ACCOUNT_TYPES.find((t) => t.value === acc.type)?.label ?? acc.type;

            return (
              <Card key={acc.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-fg">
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

      {/* Recent Transfers */}
      {transfers.length > 0 && (
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Transfers
            </h2>
            <Badge>{transfers.length}</Badge>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {transfers.map((tr) => (
              <div
                key={tr.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    <span>{tr.from_account?.name ?? "Account"}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span>{tr.to_account?.name ?? "Account"}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {formatDate(tr.transfer_date)}
                    {tr.description ? ` · ${tr.description}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-primary tabular-nums">
                    {formatCurrency(Number(tr.amount), currency)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 hover:text-rose-600"
                    disabled={isPending}
                    aria-label="Delete transfer"
                    onClick={() => handleDeleteTransfer(tr.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Account Add/Edit Modal */}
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

      {/* Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Transfer funds"
        description="Move money between accounts. Internal transfers do not affect income or expense charts."
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="tr-from">From account</Label>
              <Select
                id="tr-from"
                required
                value={fromAccountId}
                onChange={(e) => setFromAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tr-to">To account</Label>
              <Select
                id="tr-to"
                required
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="tr-amount">Amount ({currency})</Label>
              <Input
                id="tr-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label htmlFor="tr-date">Date</Label>
              <Input
                id="tr-date"
                type="date"
                required
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="tr-note">Note (optional)</Label>
            <Input
              id="tr-note"
              maxLength={240}
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="e.g., ATM cash withdrawal, credit card bill payment"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTransferOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              Record transfer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
