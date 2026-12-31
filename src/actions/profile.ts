"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getExchangeRate } from "@/lib/exchange-rates";
import { requireAuthedSession } from "@/lib/supabase/security";
import { profileSchema } from "@/lib/validators/schemas";
import type { ActionResult, CurrencyCode } from "@/lib/types";

export interface ProfileUpdateResult {
  converted: boolean;
  from: CurrencyCode;
  to: CurrencyCode;
  rate: number;
  source?: "live" | "fallback";
}

export async function updateProfile(input: {
  full_name: string;
  currency: CurrencyCode;
  month_start_day: number | string;
  convertAmounts?: boolean;
}): Promise<ActionResult<ProfileUpdateResult>> {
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

  const { data: currentProfile, error: profErr } = await supabase
    .from("profiles")
    .select("currency")
    .eq("id", user.id)
    .single();

  if (profErr || !currentProfile) {
    return { success: false, error: profErr?.message ?? "Profile not found." };
  }

  const oldCurrency = currentProfile.currency as CurrencyCode;
  const newCurrency = parsed.data.currency;
  const shouldConvert = input.convertAmounts !== false && oldCurrency !== newCurrency;

  let appliedRate = 1;
  let rateSource: "live" | "fallback" | undefined;

  if (shouldConvert) {
    const fx = await getExchangeRate(oldCurrency, newCurrency);
    appliedRate = fx.rate;
    rateSource = fx.source;

    const { error: rpcErr } = await supabase.rpc("convert_user_currency", {
      p_new_currency: newCurrency,
      p_rate: fx.rate,
    });

    if (rpcErr) {
      return { success: false, error: rpcErr.message };
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      currency: newCurrency,
      month_start_day: parsed.data.month_start_day,
    })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    data: {
      converted: shouldConvert,
      from: oldCurrency,
      to: newCurrency,
      rate: appliedRate,
      source: rateSource,
    },
  };
}
