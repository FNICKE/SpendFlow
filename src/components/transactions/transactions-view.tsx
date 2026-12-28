"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  deleteTransaction,
  getReceiptSignedUrl,
} from "@/actions/transactions";
import type {
  Account,
  Category,
  CurrencyCode,
  TransactionWithRelations,
} from "@/lib/types";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
} from "@/components/ui/primitives";
import { CategoryIcon } from "@/components/category-icon";
import { TransactionModal } from "@/components/transactions/transaction-modal";
import { CsvImportModal } from "@/components/transactions/csv-import-modal";

export function TransactionsView({
  transactions,
  totalCount,
  page,
  pageSize,
  accounts,
  categories,
  currency,
  initialFilters,
}: {
  transactions: TransactionWithRelations[];
  totalCount: number;
  page: number;
  pageSize: number;
  accounts: Account[];
  categories: Category[];
  currency: CurrencyCode;
  initialFilters: {
    q: string;
    type: string;
    category: string;
    account: string;
    from: string;
    to: string;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionWithRelations | null>(
    null
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const updateQuery = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (val) params.set(key, val);
      else params.delete(key);
    });
    if (!("page" in updates)) {
      params.delete("page");
    }
    router.push(`/transactions?${params.toString()}`);
  };

  const clearFilters = () => {
    setSearchInput("");
    router.push("/transactions");
  };

  const hasFilters = Boolean(
    initialFilters.q ||
      initialFilters.type ||
      initialFilters.category ||
      initialFilters.account ||
      initialFilters.from ||
      initialFilters.to
  );

  const exportUrl = (() => {
    const params = new URLSearchParams();
    if (initialFilters.q) params.set("q", initialFilters.q);
    if (initialFilters.type) params.set("type", initialFilters.type);
    if (initialFilters.category) params.set("category", initialFilters.category);
    if (initialFilters.account) params.set("account", initialFilters.account);
    if (initialFilters.from) params.set("from", initialFilters.from);
    if (initialFilters.to) params.set("to", initialFilters.to);
    const qs = params.toString();
    return `/api/transactions/export${qs ? `?${qs}` : ""}`;
  })();

  const handleDelete = (tx: TransactionWithRelations) => {
    if (!window.confirm("Delete this transaction? This cannot be undone.")) return;
    startTransition(async () => {
      const result = await deleteTransaction(tx.id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete transaction.");
        return;
      }
      toast.success("Transaction deleted.");
    });
  };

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Transactions
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {totalCount} {totalCount === 1 ? "entry" : "entries"} matching your
            filters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
          <a
            href={exportUrl}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
          <Button
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add transaction
          </Button>
        </div>
      </div>

      {/* Filters bar */}
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <form
            className="relative md:col-span-2"
            onSubmit={(e) => {
              e.preventDefault();
              updateQuery({ q: searchInput.trim() });
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search description..."
              className="pl-9"
            />
          </form>

          <Select
            value={initialFilters.type}
            onChange={(e) => updateQuery({ type: e.target.value })}
            aria-label="Filter by type"
          >
            <option value="">All types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </Select>

          <Select
            value={initialFilters.category}
            onChange={(e) => updateQuery({ category: e.target.value })}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>

          <Select
            value={initialFilters.account}
            onChange={(e) => updateQuery({ account: e.target.value })}
            aria-label="Filter by account"
          >
            <option value="">All accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={initialFilters.from}
              onChange={(e) => updateQuery({ from: e.target.value })}
              aria-label="From date"
              title="From date"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>To date:</span>
            <Input
              type="date"
              value={initialFilters.to}
              onChange={(e) => updateQuery({ to: e.target.value })}
              className="h-8 w-auto text-xs"
              aria-label="To date"
            />
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {/* Ledger table */}
      {transactions.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="h-5 w-5" />}
          title={hasFilters ? "No matching transactions" : "No transactions yet"}
          description={
            hasFilters
              ? "Try adjusting or clearing your filters."
              : "Start logging your income and expenses to see them here."
          }
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add first transaction
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-medium uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Account</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {formatDate(tx.transaction_date)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {tx.description || tx.categories?.name || "—"}
                        </span>
                        {tx.receipt_path && (
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(tx.receipt_path!)}
                            title="View receipt"
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3" />
                            Receipt
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                          style={{
                            backgroundColor: tx.categories?.color ?? "#64748b",
                          }}
                        >
                          <CategoryIcon
                            name={tx.categories?.icon ?? "tag"}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {tx.categories?.name ?? "Uncategorized"}
                        </span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <Badge>{tx.accounts?.name ?? "—"}</Badge>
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
                      {formatCurrency(Number(tx.amount), currency)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label="Edit transaction"
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:text-rose-600"
                          disabled={isPending}
                          aria-label="Delete transaction"
                          onClick={() => handleDelete(tx)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateQuery({ page: String(page - 1) })}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => updateQuery({ page: String(page + 1) })}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <TransactionModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        accounts={accounts}
        categories={categories}
        currency={currency}
        transaction={editingTx}
      />

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        accounts={accounts}
      />
    </div>
  );
}
