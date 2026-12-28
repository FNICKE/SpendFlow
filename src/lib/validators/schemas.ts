import { z } from "zod";
import { validateRealEmailFormat } from "./email";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Confirm your new password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .superRefine((val, ctx) => {
      const err = validateRealEmailFormat(val);
      if (err) {
        ctx.addIssue({ code: "custom", message: err });
      }
    }),
  password: z.string().min(8, "Password must be at least 8 characters"),
  currency: z.enum(["INR", "USD", "EUR", "GBP", "JPY", "CAD", "AUD"]).default("INR"),
});

export const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce
    .number()
    .finite("Enter a valid amount")
    .positive("Amount must be greater than 0")
    .max(999999999.99, "Amount is too large"),
  account_id: z.string().uuid("Select an account"),
  category_id: z.string().uuid("Select a category").nullable().optional(),
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  description: z.string().trim().max(240, "Description is too long").optional(),
});

export const budgetSchema = z.object({
  category_id: z.string().uuid("Select an expense category"),
  month: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format"),
  amount_limit: z.coerce
    .number()
    .finite("Enter a valid budget limit")
    .positive("Limit must be greater than 0")
    .max(999999999.99, "Limit is too large"),
});

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Account name is required").max(60),
  type: z.enum(["cash", "bank", "credit_card", "wallet"]),
  opening_balance: z.coerce
    .number()
    .finite("Enter a valid opening balance")
    .min(-999999999, "Balance is too low")
    .max(999999999, "Balance is too high"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(40),
  type: z.enum(["income", "expense"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid hex color"),
  icon: z.string().trim().min(1).max(32),
});

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Display name is required").max(80),
  currency: z.enum(["INR", "USD", "EUR", "GBP", "JPY", "CAD", "AUD"]),
  month_start_day: z.coerce.number().int().min(1).max(28),
});

export const recurringSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce
    .number()
    .finite("Enter a valid amount")
    .positive("Amount must be greater than 0")
    .max(999999999.99, "Amount is too large"),
  account_id: z.string().uuid("Select an account"),
  category_id: z.string().uuid("Select a category").nullable().optional(),
  description: z.string().trim().min(1, "Description is required").max(160),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
  next_run_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  is_active: z.boolean().default(true),
});

export const transferSchema = z
  .object({
    from_account_id: z.string().uuid("Select source account"),
    to_account_id: z.string().uuid("Select destination account"),
    amount: z.coerce
      .number()
      .finite("Enter a valid amount")
      .positive("Amount must be greater than 0")
      .max(999999999.99, "Amount is too large"),
    transfer_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
    description: z.string().trim().max(240).optional(),
  })
  .refine((data) => data.from_account_id !== data.to_account_id, {
    message: "Source and destination accounts must be different",
    path: ["to_account_id"],
  });

export const csvImportRowSchema = z.object({
  transaction_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  type: z.enum(["income", "expense"]),
  amount: z.coerce
    .number()
    .finite()
    .positive("Amount must be greater than 0")
    .max(999999999.99),
  description: z.string().trim().max(240).optional(),
  category_name: z.string().trim().max(60).optional(),
});
