"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { getLocalTodayString } from "@/lib/utils";
import { recurringSchema } from "@/lib/validators/schemas";
import type { ActionResult, RecurringFrequency } from "@/lib/types";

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
 * Atomically posts every active recurring transaction whose next_run_date <= today
 * via PostgreSQL RPC (`FOR UPDATE SKIP LOCKED`), preventing duplicate rows on
 * double-click or concurrent tabs. Capped at 12 occurrences per rule per call.
 */
export async function runDueRecurring(
  clientToday?: string
): Promise<ActionResult<{ createdCount: number }>> {
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };

  const today =
    clientToday && /^\d{4}-\d{2}-\d{2}$/.test(clientToday)
      ? clientToday
      : getLocalTodayString();

  const { data, error } = await supabase.rpc(
    "post_due_recurring_transactions",
    { p_today: today }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true, data: { createdCount: Number(data ?? 0) } };
}
