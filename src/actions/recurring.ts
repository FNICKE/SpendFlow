"use server";

import { revalidatePath } from "next/cache";
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  format,
  parseISO,
} from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { recurringSchema } from "@/lib/validators/schemas";
import type { ActionResult, RecurringFrequency } from "@/lib/types";

function advanceDate(dateStr: string, frequency: RecurringFrequency): string {
  const base = parseISO(dateStr);
  const next =
    frequency === "daily"
      ? addDays(base, 1)
      : frequency === "weekly"
        ? addWeeks(base, 1)
        : frequency === "monthly"
          ? addMonths(base, 1)
          : addYears(base, 1);
  return format(next, "yyyy-MM-dd");
}

function revalidateAll() {
  revalidatePath("/recurring");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

export async function createRecurring(input: {
  type: "income" | "expense";
  amount: number | string;
  account_id: string;
  category_id: string | null;
  description: string;
  frequency: RecurringFrequency;
  next_run_date: string;
  is_active?: boolean;
}): Promise<ActionResult> {
  const parsed = recurringSchema.safeParse({
    ...input,
    category_id: input.category_id || null,
    is_active: input.is_active ?? true,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recurring entry",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase.from("recurring_transactions").insert({
    user_id: user.id,
    type: parsed.data.type,
    amount: parsed.data.amount,
    account_id: parsed.data.account_id,
    category_id: parsed.data.category_id ?? null,
    description: parsed.data.description,
    frequency: parsed.data.frequency,
    next_run_date: parsed.data.next_run_date,
    is_active: parsed.data.is_active,
  });

  if (error) return { success: false, error: error.message };

  revalidateAll();
  return { success: true };
}

export async function updateRecurring(
  id: string,
  input: {
    type: "income" | "expense";
    amount: number | string;
    account_id: string;
    category_id: string | null;
    description: string;
    frequency: RecurringFrequency;
    next_run_date: string;
    is_active?: boolean;
  }
): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid recurring rule ID." };
  const parsed = recurringSchema.safeParse({
    ...input,
    category_id: input.category_id || null,
    is_active: input.is_active ?? true,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recurring entry",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("recurring_transactions")
    .update({
      type: parsed.data.type,
      amount: parsed.data.amount,
      account_id: parsed.data.account_id,
      category_id: parsed.data.category_id ?? null,
      description: parsed.data.description,
      frequency: parsed.data.frequency,
      next_run_date: parsed.data.next_run_date,
      is_active: parsed.data.is_active,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  revalidateAll();
  return { success: true };
}

export async function toggleRecurringActive(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid recurring rule ID." };
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("recurring_transactions")
    .update({ is_active: isActive })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  revalidateAll();
  return { success: true };
}

export async function deleteRecurring(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid recurring rule ID." };
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("recurring_transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  revalidateAll();
  return { success: true };
}

/**
 * Posts every active recurring transaction whose next_run_date <= today
 * into `transactions` and advances its next_run_date accordingly.
 * Capped at 12 occurrences per rule per click to avoid runaway loops.
 */
export async function runDueRecurring(): Promise<
  ActionResult<{ createdCount: number }>
> {
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const today = format(new Date(), "yyyy-MM-dd");

  const { data: dueRules, error: fetchError } = await supabase
    .from("recurring_transactions")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .lte("next_run_date", today);

  if (fetchError) return { success: false, error: fetchError.message };
  if (!dueRules || dueRules.length === 0) {
    return { success: true, data: { createdCount: 0 } };
  }

  let createdCount = 0;

  for (const rule of dueRules) {
    let runDate = rule.next_run_date as string;
    let loops = 0;
    const toInsert: {
      user_id: string;
      account_id: string;
      category_id: string | null;
      type: "income" | "expense";
      amount: number;
      transaction_date: string;
      description: string;
    }[] = [];

    while (runDate <= today && loops < 12) {
      toInsert.push({
        user_id: user.id,
        account_id: rule.account_id,
        category_id: rule.category_id,
        type: rule.type,
        amount: Number(rule.amount),
        transaction_date: runDate,
        description: `${rule.description} (Recurring)`,
      });
      runDate = advanceDate(runDate, rule.frequency as RecurringFrequency);
      loops += 1;
    }

    if (toInsert.length > 0) {
      const { error: insertError } = await supabase
        .from("transactions")
        .insert(toInsert);
      if (insertError) {
        return { success: false, error: insertError.message };
      }

      const { error: updateError } = await supabase
        .from("recurring_transactions")
        .update({ next_run_date: runDate })
        .eq("id", rule.id)
        .eq("user_id", user.id);
      if (updateError) {
        return { success: false, error: updateError.message };
      }

      createdCount += toInsert.length;
    }
  }

  revalidateAll();
  return { success: true, data: { createdCount } };
}
