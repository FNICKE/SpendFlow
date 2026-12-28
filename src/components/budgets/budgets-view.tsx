"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Copy,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from "lucide-react";
import {
  copyBudgetsFromPreviousMonth,
  deleteBudget,
  upsertBudget,
} from "@/actions/budgets";
import type { BudgetWithProgress, Category, CurrencyCode } from "@/lib/types";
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
import { CategoryIcon } from "@/components/category-icon";
import { MonthSwitcher } from "@/components/layout/month-switcher";

export function BudgetsView({
  monthKey,
  monthLabel,
  budgets,
  expenseCategories,
  currency,
}: {
  monthKey: string;
  monthLabel: string;
  budgets: BudgetWithProgress[];
  expenseCategories: Category[];
  currency: CurrencyCode;
}) {
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryId, setCategoryId] = useState(expenseCategories[0]?.id ?? "");
  const [amountLimit, setAmountLimit] = useState("");

  const totalLimit = budgets.reduce((sum, b) => sum + Number(b.amount_limit), 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
  const overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  const openCreate = () => {
    const usedIds = new Set(budgets.map((b) => b.category_id));
    const firstAvailable = expenseCategories.find((c) => !usedIds.has(c.id));
    setCategoryId(firstAvailable?.id ?? expenseCategories[0]?.id ?? "");
    setAmountLimit("");
    setModalOpen(true);
  };

  const openEdit = (b: BudgetWithProgress) => {
    setCategoryId(b.category_id);
    setAmountLimit(String(b.amount_limit));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await upsertBudget({
        category_id: categoryId,
        month: monthKey,
        amount_limit: amountLimit,
      });
      if (!result.success) {
        toast.error(result.error ?? "Failed to save budget.");
        return;
      }
      toast.success("Budget saved.");
      setModalOpen(false);
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("Remove this category budget for the month?")) return;
    startTransition(async () => {
      const result = await deleteBudget(id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete budget.");
        return;
      }
      toast.success("Budget removed.");
    });
  };

  const handleCopyLastMonth = () => {
    startTransition(async () => {
      const result = await copyBudgetsFromPreviousMonth(monthKey);
      if (!result.success) {
        toast.error(result.error ?? "Could not copy previous month budgets.");
        return;
      }
      const count = result.data?.copiedCount ?? 0;
      toast.success(
        `Copied ${count} ${count === 1 ? "budget" : "budgets"} from last month.`
      );
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Budgets
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Track monthly spending limits for {monthLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MonthSwitcher monthKey={monthKey} />
          <Button
            variant="outline"
            loading={isPending}
            onClick={handleCopyLastMonth}
          >
            <Copy className="h-4 w-4" />
            Copy last month
          </Button>
          <Button onClick={openCreate} disabled={expenseCategories.length === 0}>
            <Plus className="h-4 w-4" />
            Set budget
          </Button>
        </div>
      </div>

      {/* Overall progress card */}
      {budgets.length > 0 && (
        <Card className="p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Total Monthly Budget
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(totalSpent, currency)}{" "}
                <span className="text-base font-normal text-slate-400">
                  / {formatCurrency(totalLimit, currency)}
                </span>
              </p>
            </div>
            <Badge
              variant={
                overallPct >= 100
                  ? "expense"
                  : overallPct >= 80
                    ? "warning"
                    : "income"
              }
            >
              {overallPct.toFixed(0)}% used
            </Badge>
          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                    overallPct >= 100
                      ? "bg-expense"
                      : overallPct >= 80
                        ? "bg-warning"
                        : "bg-primary"
              )}
              style={{ width: `${Math.min(100, overallPct)}%` }}
            />
          </div>
        </Card>
      )}

      {/* Budget cards */}
      {budgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-5 w-5" />}
          title="No budgets for this month"
          description="Set limits on your expense categories to stay on track."
          action={
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Set first budget
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {budgets.map((b) => {
            const isOver = b.percentage >= 100;
            const isWarn = b.percentage >= 80 && b.percentage < 100;
            return (
              <Card key={b.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: b.category?.color ?? "#6366f1" }}
                    >
                      <CategoryIcon
                        name={b.category?.icon ?? "tag"}
                        className="h-4.5 w-4.5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {b.category?.name ?? "Category"}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {b.percentage.toFixed(0)}% spent
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(b)}
                      aria-label="Edit budget"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hover:text-rose-600"
                      disabled={isPending}
                      onClick={() => handleDelete(b.id)}
                      aria-label="Delete budget"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      isOver
                        ? "bg-rose-500"
                        : isWarn
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    )}
                    style={{ width: `${Math.min(100, b.percentage)}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                    {formatCurrency(b.spent, currency)} of{" "}
                    {formatCurrency(Number(b.amount_limit), currency)}
                  </span>
                  {isOver ? (
                    <Badge variant="expense">
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      Over by {formatCurrency(Math.abs(b.remaining), currency)}
                    </Badge>
                  ) : isWarn ? (
                    <Badge variant="warning">
                      {formatCurrency(b.remaining, currency)} left
                    </Badge>
                  ) : (
                    <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCurrency(b.remaining, currency)} left
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Set monthly budget"
        description={`Choose an expense category and limit for ${monthLabel}.`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="budget-category">Expense category</Label>
            <Select
              id="budget-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {expenseCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="budget-limit">Monthly limit ({currency})</Label>
            <Input
              id="budget-limit"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amountLimit}
              onChange={(e) => setAmountLimit(e.target.value)}
              placeholder="e.g., 10000"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              Save budget
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
