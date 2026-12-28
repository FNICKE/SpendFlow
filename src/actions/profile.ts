"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAuthedSession } from "@/lib/supabase/security";
import { profileSchema } from "@/lib/validators/schemas";
import type { ActionResult, CurrencyCode } from "@/lib/types";

export async function updateProfile(input: {
  full_name: string;
  currency: CurrencyCode;
  month_start_day: number | string;
}): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile settings",
    };
  }

  const supabase = await createClient();
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return { success: false, error: auth.error };
  const user = auth.user;

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      currency: parsed.data.currency,
      month_start_day: parsed.data.month_start_day,
    })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}
