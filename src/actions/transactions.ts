"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  csvImportRowSchema,
  transactionSchema,
} from "@/lib/validators/schemas";
import { ALLOWED_RECEIPT_TYPES, MAX_RECEIPT_SIZE_BYTES } from "@/lib/constants";
import type { ActionResult } from "@/lib/types";

function revalidateAppViews() {
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/budgets");
  revalidatePath("/accounts");
  revalidatePath("/reports");
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "receipt";
}

function validateReceiptFile(file: File): string | null {
  if (file.size > MAX_RECEIPT_SIZE_BYTES) {
    return "Receipt file must be 5 MB or smaller.";
  }
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
    return "Receipt must be a JPG, PNG, WebP image, or PDF.";
  }
  return null;
}

export async function createTransaction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const rawCategory = formData.get("category_id");
  const parsed = transactionSchema.safeParse({
    type: formData.get("type"),
    amount: formData.get("amount"),
    account_id: formData.get("account_id"),
    category_id: rawCategory && String(rawCategory).trim() !== "" ? String(rawCategory) : null,
    transaction_date: formData.get("transaction_date"),
    description: formData.get("description") ? String(formData.get("description")) : undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transaction data",
    };
  }

  const receipt = formData.get("receipt");
  const receiptFile =
    receipt instanceof File && receipt.size > 0 ? receipt : null;

  if (receiptFile) {
    const fileError = validateReceiptFile(receiptFile);
    if (fileError) return { success: false, error: fileError };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "You must be signed in." };

  const { data: inserted, error } = await supabase
    .from("transactions")
    .insert({
      user_id: user.id,
      type: parsed.data.type,
      amount: parsed.data.amount,
      account_id: parsed.data.account_id,
      category_id: parsed.data.category_id ?? null,
      transaction_date: parsed.data.transaction_date,
      description: parsed.data.description || null,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { success: false, error: error?.message ?? "Failed to create transaction." };
  }

  if (receiptFile) {
    const storagePath = `${user.id}/${inserted.id}/${Date.now()}-${sanitizeFilename(receiptFile.name)}`;
    const { error: uploadError } = await supabase.storage
      .from("receipts")
      .upload(storagePath, receiptFile, {
        contentType: receiptFile.type,
        upsert: false,
      });

    if (uploadError) {
      revalidateAppViews();
      return {
        success: true,
        data: { id: inserted.id },
        error: `Transaction saved, but receipt upload failed: ${uploadError.message}`,
      };
    }

    await supabase
      .from("transactions")
      .update({ receipt_path: storagePath })
      .eq("id", inserted.id)
      .eq("user_id", user.id);
  }

  revalidateAppViews();
  return { success: true, data: { id: inserted.id } };
}

export async function updateTransaction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const rawCategory = formData.get("category_id");
  const parsed = transactionSchema.safeParse({
    type: formData.get("type"),
    amount: formData.get("amount"),
    account_id: formData.get("account_id"),
    category_id: rawCategory && String(rawCategory).trim() !== "" ? String(rawCategory) : null,
    transaction_date: formData.get("transaction_date"),
    description: formData.get("description") ? String(formData.get("description")) : undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid transaction data",
    };
  }

  const removeReceipt = formData.get("remove_receipt") === "true";
  const receipt = formData.get("receipt");
  const receiptFile =
    receipt instanceof File && receipt.size > 0 ? receipt : null;

  if (receiptFile) {
    const fileError = validateReceiptFile(receiptFile);
    if (fileError) return { success: false, error: fileError };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "You must be signed in." };

  const { data: existing, error: fetchError } = await supabase
    .from("transactions")
    .select("receipt_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "Transaction not found." };
  }

  let nextReceiptPath: string | null = existing.receipt_path;

  if (removeReceipt && existing.receipt_path) {
    await supabase.storage.from("receipts").remove([existing.receipt_path]);
    nextReceiptPath = null;
  }

  if (receiptFile) {
    if (existing.receipt_path) {
      await supabase.storage.from("receipts").remove([existing.receipt_path]);
    }
    const storagePath = `${user.id}/${id}/${Date.now()}-${sanitizeFilename(receiptFile.name)}`;
    const { error: uploadError } = await supabase.storage
      .from("receipts")
      .upload(storagePath, receiptFile, {
        contentType: receiptFile.type,
        upsert: false,
      });

    if (uploadError) {
      return { success: false, error: `Receipt upload failed: ${uploadError.message}` };
    }
    nextReceiptPath = storagePath;
  }

  const { error } = await supabase
    .from("transactions")
    .update({
      type: parsed.data.type,
      amount: parsed.data.amount,
      account_id: parsed.data.account_id,
      category_id: parsed.data.category_id ?? null,
      transaction_date: parsed.data.transaction_date,
      description: parsed.data.description || null,
      receipt_path: nextReceiptPath,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAppViews();
  return { success: true };
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "You must be signed in." };

  const { data: existing } = await supabase
    .from("transactions")
    .select("receipt_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  if (existing?.receipt_path) {
    await supabase.storage.from("receipts").remove([existing.receipt_path]);
  }

  revalidateAppViews();
  return { success: true };
}

export async function getReceiptSignedUrl(
  receiptPath: string
): Promise<ActionResult<{ url: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "You must be signed in." };

  const isOwner = receiptPath.startsWith(`${user.id}/`);
  if (!isOwner) {
    // Only super_admin may view another user's receipts
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "super_admin") {
      return { success: false, error: "Unauthorized receipt path." };
    }
  }

  const { data, error } = await supabase.storage
    .from("receipts")
    .createSignedUrl(receiptPath, 300);

  if (error || !data?.signedUrl) {
    return { success: false, error: error?.message ?? "Could not generate receipt link." };
  }

  return { success: true, data: { url: data.signedUrl } };
}

export interface CsvImportRowInput {
  transaction_date: string;
  type: "income" | "expense";
  amount: number | string;
  description?: string;
  category_name?: string;
}

export async function bulkImportTransactions(
  accountId: string,
  rows: CsvImportRowInput[]
): Promise<ActionResult<{ importedCount: number; skippedCount: number }>> {
  if (!accountId || !/^[0-9a-f-]{36}$/i.test(accountId)) {
    return { success: false, error: "Select a valid target account." };
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return { success: false, error: "No rows to import." };
  }
  if (rows.length > 500) {
    return {
      success: false,
      error: "Please import at most 500 rows at a time.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const { data: userCategories } = await supabase
    .from("categories")
    .select("id, name, type")
    .eq("user_id", user.id);

  const catLookup = new Map<string, string>();
  for (const c of userCategories ?? []) {
    catLookup.set(`${c.type}:${c.name.trim().toLowerCase()}`, c.id);
  }

  const toInsert: {
    user_id: string;
    account_id: string;
    category_id: string | null;
    type: "income" | "expense";
    amount: number;
    transaction_date: string;
    description: string | null;
  }[] = [];

  let skippedCount = 0;
  for (const row of rows) {
    const parsed = csvImportRowSchema.safeParse(row);
    if (!parsed.success) {
      skippedCount += 1;
      continue;
    }

    const catKey = parsed.data.category_name
      ? `${parsed.data.type}:${parsed.data.category_name.trim().toLowerCase()}`
      : "";
    toInsert.push({
      user_id: user.id,
      account_id: accountId,
      category_id: catKey ? (catLookup.get(catKey) ?? null) : null,
      type: parsed.data.type,
      amount: parsed.data.amount,
      transaction_date: parsed.data.transaction_date,
      description: parsed.data.description || null,
    });
  }

  if (toInsert.length === 0) {
    return {
      success: false,
      error: "No valid rows matched the required CSV format.",
    };
  }

  const { error } = await supabase.from("transactions").insert(toInsert);
  if (error) return { success: false, error: error.message };

  revalidateAppViews();
  return {
    success: true,
    data: { importedCount: toInsert.length, skippedCount },
  };
}
