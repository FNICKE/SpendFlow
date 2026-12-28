"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { transferSchema } from "@/lib/validators/schemas";
import type { ActionResult } from "@/lib/types";

export async function createTransfer(input: {
  from_account_id: string;
  to_account_id: string;
  amount: number | string;
  transfer_date: string;
  description?: string;
}): Promise<ActionResult> {
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transfer details",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase.from("transfers").insert({
    user_id: user.id,
    from_account_id: parsed.data.from_account_id,
    to_account_id: parsed.data.to_account_id,
    amount: parsed.data.amount,
    transfer_date: parsed.data.transfer_date,
    description: parsed.data.description || null,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteTransfer(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid transfer ID." };
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("transfers")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { success: false, error: error.message };

  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  return { success: true };
}
