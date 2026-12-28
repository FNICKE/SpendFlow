"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "@/actions/categories";
import { CATEGORY_COLORS, CATEGORY_ICONS } from "@/lib/constants";
import type { Category, TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
} from "@/components/ui/primitives";
import { CategoryIcon } from "@/components/category-icon";

export function CategoriesView({ categories }: { categories: Category[] }) {
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState<string>("tag");

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const incomeCategories = categories.filter((c) => c.type === "income");

  const openCreate = (defaultType: TransactionType) => {
    setEditing(null);
    setName("");
    setType(defaultType);
    setColor(defaultType === "income" ? "#10b981" : "#6366f1");
    setIcon(defaultType === "income" ? "briefcase" : "tag");
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color);
    setIcon(cat.icon);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const result = editing
        ? await updateCategory(editing.id, { name, type, color, icon })
        : await createCategory({ name, type, color, icon });

      if (!result.success) {
        toast.error(result.error ?? "Failed to save category.");
        return;
      }
      toast.success(editing ? "Category updated." : "Category created.");
      setModalOpen(false);
    });
  };

  const handleDelete = (cat: Category) => {
    if (
      !window.confirm(
        `Delete category "${cat.name}"? Existing transactions will become Uncategorized.`
      )
    )
      return;
    startTransition(async () => {
      const result = await deleteCategory(cat.id);
      if (!result.success) {
        toast.error(result.error ?? "Failed to delete category.");
        return;
      }
      toast.success("Category deleted.");
    });
  };

  const renderGroup = (
    title: string,
    items: Category[],
    groupType: TransactionType
  ) => (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          <Badge variant={groupType === "income" ? "income" : "expense"}>
            {items.length}
          </Badge>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => openCreate(groupType)}
        >
          <Plus className="h-3.5 w-3.5" />
          Add {groupType}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((cat) => (
          <div
            key={cat.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3 dark:border-slate-800"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: cat.color }}
              >
                <CategoryIcon name={cat.icon} className="h-4.5 w-4.5" />
              </span>
              <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {cat.name}
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => openEdit(cat)}
                aria-label="Edit category"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 hover:text-rose-600"
                disabled={isPending}
                onClick={() => handleDelete(cat)}
                aria-label="Delete category"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Categories
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Customize colors and icons for your income and expense categories.
          </p>
        </div>
        <Button onClick={() => openCreate("expense")}>
          <Plus className="h-4 w-4" />
          New category
        </Button>
      </div>

      {renderGroup("Expense Categories", expenseCategories, "expense")}
      {renderGroup("Income Categories", incomeCategories, "income")}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit category" : "New category"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(["expense", "income"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setType(opt)}
                className={cn(
                  "rounded-lg py-2 text-sm font-semibold capitalize transition cursor-pointer",
                  type === opt
                    ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                    : "text-slate-500"
                )}
              >
                {opt}
              </button>
            ))}
          </div>

          <div>
            <Label htmlFor="cat-name">Category name</Label>
            <Input
              id="cat-name"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Subscriptions"
            />
          </div>

          <div>
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className={cn(
                    "h-7 w-7 rounded-full transition cursor-pointer",
                    color === hex && "ring-2 ring-offset-2 ring-slate-900 dark:ring-white"
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <Label>Icon</Label>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">
              {CATEGORY_ICONS.map((iconName) => (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  aria-label={`Select icon ${iconName}`}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg border transition cursor-pointer",
                    icon === iconName
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-300"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  )}
                >
                  <CategoryIcon name={iconName} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              {editing ? "Save changes" : "Create category"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
