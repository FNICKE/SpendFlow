"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import {
  createRecurring,
  deleteRecurring,
  runDueRecurring,
  toggleRecurringActive,
  updateRecurring,
} from "@/actions/recurring";
import type {
  Account,
  Category,
  CurrencyCode,
  RecurringFrequency,
  RecurringWithRelations,
  TransactionType,
} from "@/lib/types";
import { cn, formatCurrency, formatDate, getLocalTodayString } from "@/lib/utils";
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

const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export function RecurringView({
  rules,
  accounts,
  categories,
  currency,
  todayStr,
}: {
  rules: RecurringWithRelations[];
  accounts: Account[];
  categories: Category[];
  currency: CurrencyCode;
  todayStr: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringWithRelations | null>(null);

  const dueCount = rules.filter(
    (r) => r.is_active && r.next_run_date <= todayStr
  ).length;
  const activeMonthlyExpense = rules
    .filter((r) => r.is_active && r.type === "expense")
    .reduce((sum, r) => {
      const amt = Number(r.amount);
      if (r.frequency === "daily") return sum + amt * 30;
      if (r.frequency === "weekly") return sum + amt * 4.33;
      if (r.frequency === "yearly") return sum + amt / 12;
      return sum + amt;
    }, 0);

  const handleRunDue = () => {
    startTransition(async () => {
      const result = await runDueRecurring(getLocalTodayString());
      if (!result.success) {
        toast.error(result.error ?? "Failed to post due transactions.");
        return;
      }
      const count = result.data?.createdCount ?? 0;
      if (count === 0) {
        toast.info("No recurring transactions are due right now.");
      } else {
        toast.success(`Posted ${count} due recurring ${count === 1 ? "entry" : "entries"}.`);
      }
    });
  };

  const handleToggle = (rule: RecurringWithRelations) => {
    startTransition(async () => {
      const result = await toggleRecurringActive(rule.id, !rule.is_active);
      if (!result.success) {
        toast.error(result.error ?? "Could not update status.");
        return;
      }
      toast.success(rule.is_active ? "Rule paused." : "Rule resumed.");
    });
  };

  const handleDelete = (rule: RecurringWithRelations) => {
    if (!window.confirm(`Delete recurring rule "${rule.description}"?`)) return;
    startTransition(async () => {
      const result = await deleteRecurring(rule.id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete rule.");
        return;
      }
      toast.success("Recurring rule deleted.");
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Recurring &amp; Subscriptions
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Automate rent, salaries, EMIs, SIPs, and recurring subscriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            loading={isPending}
            disabled={dueCount === 0}
            onClick={handleRunDue}
          >
            <CalendarClock className="h-4 w-4" />
            Post due ({dueCount})
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add recurring
          </Button>
        </div>
      </div>

      {/* Summary strip */}
      {rules.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Active Rules
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {rules.filter((r) => r.is_active).length}
            </p>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Due Now
            </p>
            <p
              className={cn(
                "mt-2 text-2xl font-bold tabular-nums",
                dueCount > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-slate-900 dark:text-white"
              )}
            >
              {dueCount}
            </p>
          </Card>
          <Card className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Est. Monthly Expenses
            </p>
            <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {formatCurrency(activeMonthlyExpense, currency)}
            </p>
          </Card>
        </div>
      )}

      {rules.length === 0 ? (
        <EmptyState
          icon={<Repeat className="h-5 w-5" />}
          title="No recurring entries yet"
          description="Add your rent, salary, Netflix, or loan EMIs so you can post them in one click."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add first recurring rule
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rules.map((rule) => {
            const isDue = rule.is_active && rule.next_run_date <= todayStr;
            return (
              <Card
                key={rule.id}
                className={cn("p-5", !rule.is_active && "opacity-65")}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{
                        backgroundColor: rule.categories?.color ?? "#1f6b49",
                      }}
                    >
                      <CategoryIcon
                        name={rule.categories?.icon ?? "tag"}
                        className="h-4.5 w-4.5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-white">
                        {rule.description}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {rule.categories?.name ?? "Uncategorized"} &middot;{" "}
                        {rule.accounts?.name ?? "Account"}
                      </p>
                    </div>
                  </div>
                  <Badge variant={rule.type === "income" ? "income" : "expense"}>
                    {rule.frequency}
                  </Badge>
                </div>

                <p
                  className={cn(
                    "mt-4 text-xl font-bold tabular-nums",
                    rule.type === "income"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-900 dark:text-white"
                  )}
                >
                  {rule.type === "income" ? "+" : "-"}
                  {formatCurrency(Number(rule.amount), currency)}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Next:{" "}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {formatDate(rule.next_run_date)}
                    </strong>
                  </span>
                  {isDue ? (
                    <Badge variant="warning">Due now</Badge>
                  ) : !rule.is_active ? (
                    <Badge>Paused</Badge>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleToggle(rule)}
                  >
                    {rule.is_active ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Resume
                      </>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Edit recurring rule"
                    onClick={() => {
                      setEditing(rule);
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
                    aria-label="Delete recurring rule"
                    onClick={() => handleDelete(rule)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <RecurringModalForm
          key={editing?.id ?? "new"}
          open={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          rule={editing}
          accounts={accounts}
          categories={categories}
          currency={currency}
          defaultDate={todayStr}
        />
      )}
    </div>
  );
}

function RecurringModalForm({
  open,
  onClose,
  rule,
  accounts,
  categories,
  currency,
  defaultDate,
}: {
  open: boolean;
  onClose: () => void;
  rule: RecurringWithRelations | null;
  accounts: Account[];
  categories: Category[];
  currency: CurrencyCode;
  defaultDate: string;
}) {
  const isEditing = Boolean(rule);
  const [isPending, startTransition] = useTransition();
  const [type, setType] = useState<TransactionType>(rule?.type ?? "expense");
  const [description, setDescription] = useState(rule?.description ?? "");
  const [amount, setAmount] = useState(rule ? String(rule.amount) : "");
  const [accountId, setAccountId] = useState(
    rule?.account_id ?? accounts[0]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(rule?.category_id ?? "");
  const [frequency, setFrequency] = useState<RecurringFrequency>(
    rule?.frequency ?? "monthly"
  );
  const [nextRunDate, setNextRunDate] = useState(
    rule?.next_run_date ?? defaultDate
  );

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        type,
        description,
        amount,
        account_id: accountId,
        category_id: categoryId || null,
        frequency,
        next_run_date: nextRunDate,
        is_active: rule?.is_active ?? true,
      };
      const result =
        isEditing && rule
          ? await updateRecurring(rule.id, payload)
          : await createRecurring(payload);
      if (!result.success) {
        toast.error(result.error ?? "Failed to save recurring rule.");
        return;
      }
      toast.success(
        isEditing ? "Recurring rule updated." : "Recurring rule added."
      );
      onClose();
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit recurring rule" : "Add recurring rule"}
      description="Schedule a repeating income or expense entry."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(["expense", "income"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setType(opt);
                const valid = categories.some(
                  (c) => c.id === categoryId && c.type === opt
                );
                if (!valid) setCategoryId("");
              }}
              className={cn(
                "rounded-lg py-2 text-sm font-semibold capitalize transition cursor-pointer",
                type === opt
                  ? opt === "expense"
                    ? "bg-white text-rose-600 shadow-xs dark:bg-slate-900 dark:text-rose-400"
                    : "bg-white text-emerald-600 shadow-xs dark:bg-slate-900 dark:text-emerald-400"
                  : "text-slate-600"
              )}
            >
              {opt}
            </button>
          ))}
        </div>

        <div>
          <Label htmlFor="rec-desc">Description</Label>
          <Input
            id="rec-desc"
            required
            maxLength={160}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Apartment Rent, Netflix, Monthly Salary"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="rec-amount">Amount ({currency})</Label>
            <Input
              id="rec-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="rec-freq">Frequency</Label>
            <Select
              id="rec-freq"
              value={frequency}
              onChange={(e) =>
                setFrequency(e.target.value as RecurringFrequency)
              }
            >
              {FREQUENCIES.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="rec-account">Account</Label>
            <Select
              id="rec-account"
              required
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="rec-category">Category</Label>
            <Select
              id="rec-category"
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
          <Label htmlFor="rec-date">Next run date</Label>
          <Input
            id="rec-date"
            type="date"
            required
            value={nextRunDate}
            onChange={(e) => setNextRunDate(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isPending}>
            {isEditing ? "Save changes" : "Add rule"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
