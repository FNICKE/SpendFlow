"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isUuid, requireAuthedSession } from "@/lib/supabase/security";
import { categorySchema } from "@/lib/validators/schemas";
import type { ActionResult, TransactionType } from "@/lib/types";

export async function createCategory(input: {
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase.from("categories").insert({
    user_id: user.id,
    name: parsed.data.name,
    type: parsed.data.type,
    color: parsed.data.color,
    icon: parsed.data.icon,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "A category with this name and type already exists.",
      };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/categories");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateCategory(
  id: string,
  input: {
    name: string;
    type: TransactionType;
    color: string;
    icon: string;
  }
): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid category ID." };
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category details",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("categories")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      color: parsed.data.color,
      icon: parsed.data.icon,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "23505") {
      return {
        success: false,
        error: "A category with this name and type already exists.",
      };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/categories");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  if (!isUuid(id)) return { success: false, error: "Invalid category ID." };
  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/categories");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { success: true };
}
