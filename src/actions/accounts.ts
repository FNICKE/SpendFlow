"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { accountSchema } from "@/lib/validators/schemas";
import type { ActionResult, AccountType } from "@/lib/types";

export async function createAccount(input: {
  name: string;
  type: AccountType;
  opening_balance: number | string;
}): Promise<ActionResult> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid account details",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase.from("accounts").insert({
    user_id: user.id,
    name: parsed.data.name,
    type: parsed.data.type,
    opening_balance: parsed.data.opening_balance,
  });

  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "An account with this name already exists." };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/accounts");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateAccount(
  id: string,
  input: {
    name: string;
    type: AccountType;
    opening_balance: number | string;
  }
): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid account ID." };
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid account details",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("accounts")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      opening_balance: parsed.data.opening_balance,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "An account with this name already exists." };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/accounts");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid account ID." };
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("accounts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "23503") {
      return {
        success: false,
        error:
          "Cannot delete this account because it is linked to existing transactions, transfers, or recurring rules.",
      };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/accounts");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  return { success: true };
}
