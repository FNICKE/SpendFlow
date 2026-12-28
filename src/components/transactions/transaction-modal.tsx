"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Paperclip, Trash2, UploadCloud } from "lucide-react";
import {
  createTransaction,
  updateTransaction,
} from "@/actions/transactions";
import type {
  Account,
  Category,
  CurrencyCode,
  TransactionType,
  TransactionWithRelations,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, Input, Label, Modal, Select } from "@/components/ui/primitives";

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  currency: CurrencyCode;
  transaction?: TransactionWithRelations | null;
}

export function TransactionModal(props: TransactionModalProps) {
  if (!props.open) return null;
  const formKey = props.transaction?.id ?? "new";
  return <TransactionModalForm key={formKey} {...props} />;
}

function TransactionModalForm({
  open,
  onClose,
  accounts,
  categories,
  currency,
  transaction,
}: TransactionModalProps) {
  const isEditing = Boolean(transaction);
  const [isPending, startTransition] = useTransition();

  const [type, setType] = useState<TransactionType>(
    transaction?.type ?? "expense"
  );
  const [amount, setAmount] = useState(
    transaction ? String(transaction.amount) : ""
  );
  const [accountId, setAccountId] = useState(
    transaction?.account_id ?? accounts[0]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    transaction?.category_id ?? ""
  );
  const [date, setDate] = useState(
    transaction?.transaction_date ?? new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState(
    transaction?.description ?? ""
  );
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const stillValid = categories.some(
      (c) => c.id === categoryId && c.type === nextType
    );
    if (!stillValid) setCategoryId("");
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!accountId) {
      toast.error("Please create an account first under Accounts.");
      return;
    }

    const formData = new FormData();
    formData.set("type", type);
    formData.set("amount", amount);
    formData.set("account_id", accountId);
    formData.set("category_id", categoryId);
    formData.set("transaction_date", date);
    formData.set("description", description);
    if (removeReceipt) formData.set("remove_receipt", "true");
    if (receiptFile) formData.set("receipt", receiptFile);

    startTransition(async () => {
      const result = isEditing && transaction
        ? await updateTransaction(transaction.id, formData)
        : await createTransaction(formData);

      if (!result.success) {
        toast.error(result.error ?? "Failed to save transaction.");
        return;
      }

      if (result.error) {
        toast.warning(result.error);
      } else {
        toast.success(
          isEditing ? "Transaction updated." : "Transaction added."
        );
      }
      onClose();
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit transaction" : "Add transaction"}
      description={
        isEditing
          ? "Update the transaction details or attach a new receipt."
          : "Record an expense or income entry."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Income / Expense segmented toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(["expense", "income"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => handleTypeChange(option)}
              className={cn(
                "rounded-lg py-2 text-sm font-semibold capitalize transition-all cursor-pointer",
                type === option
                  ? option === "expense"
                    ? "bg-white text-rose-600 shadow-xs dark:bg-slate-900 dark:text-rose-400"
                    : "bg-white text-emerald-600 shadow-xs dark:bg-slate-900 dark:text-emerald-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              {option}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="tx-amount">Amount ({currency})</Label>
            <Input
              id="tx-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="text-base font-semibold"
            />
          </div>

          <div>
            <Label htmlFor="tx-date">Date</Label>
            <Input
              id="tx-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="tx-account">Account</Label>
            <Select
              id="tx-account"
              required
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.length === 0 && (
                <option value="">No accounts — create one first</option>
              )}
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="tx-category">Category</Label>
            <Select
              id="tx-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Uncategorized</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="tx-description">Note / Description</Label>
          <Input
            id="tx-description"
            type="text"
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              type === "expense"
                ? "e.g., Grocery shopping at BigBasket"
                : "e.g., Monthly salary deposit"
            }
          />
        </div>

        {/* Receipt upload */}
        <div>
          <Label htmlFor="tx-receipt">Receipt (optional, max 5 MB)</Label>
          {isEditing && transaction?.receipt_path && !removeReceipt && !receiptFile && (
            <div className="mb-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/60">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Paperclip className="h-3.5 w-3.5" />
                Current receipt attached
              </span>
              <button
                type="button"
                onClick={() => setRemoveReceipt(true)}
                className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          )}

          <label
            htmlFor="tx-receipt"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-indigo-500/60"
          >
            <UploadCloud className="mb-1.5 h-5 w-5 text-slate-400" />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {receiptFile
                ? receiptFile.name
                : "Click to upload JPG, PNG, WebP, or PDF"}
            </span>
            <input
              id="tx-receipt"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setReceiptFile(file);
                if (file) setRemoveReceipt(false);
              }}
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isPending}>
            {isEditing ? "Save changes" : "Add transaction"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
