"use server";

import { revalidatePath } from "next/cache";
import { format, parseISO, subMonths } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { budgetSchema } from "@/lib/validators/schemas";
import type { ActionResult } from "@/lib/types";

export async function upsertBudget(input: {
  category_id: string;
  month: string;
  amount_limit: number | string;
}): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid budget details",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const monthDate = `${parsed.data.month}-01`;

  const { error } = await supabase.from("budgets").upsert(
    {
      user_id: user.id,
      category_id: parsed.data.category_id,
      month: monthDate,
      amount_limit: parsed.data.amount_limit,
    },
    { onConflict: "user_id,category_id,month" }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteBudget(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid budget ID." };
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function copyBudgetsFromPreviousMonth(
  targetMonthKey: string
): Promise<ActionResult<{ copiedCount: number }>> {
  if (!/^\d{4}-\d{2}$/.test(targetMonthKey)) {
    return { success: false, error: "Invalid month format." };
  }

  const targetDate = `${targetMonthKey}-01`;
  const prevDate = format(subMonths(parseISO(targetDate), 1), "yyyy-MM-01");

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { data: prevBudgets, error: fetchError } = await supabase
    .from("budgets")
    .select("category_id, amount_limit")
    .eq("user_id", user.id)
    .eq("month", prevDate);

  if (fetchError) return { success: false, error: fetchError.message };
  if (!prevBudgets || prevBudgets.length === 0) {
    return {
      success: false,
      error: "No budgets found in the previous month to copy.",
    };
  }

  const payload = prevBudgets.map((b) => ({
    user_id: user.id,
    category_id: b.category_id,
    month: targetDate,
    amount_limit: Number(b.amount_limit),
  }));

  const { error: upsertError } = await supabase
    .from("budgets")
    .upsert(payload, { onConflict: "user_id,category_id,month" });

  if (upsertError) return { success: false, error: upsertError.message };

  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { success: true, data: { copiedCount: payload.length } };
}
