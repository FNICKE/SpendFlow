#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Config & Authenticated Supabase Client (RLS enforced on every query)
// ---------------------------------------------------------------------------
const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SPENDFLOW_EMAIL = process.env.SPENDFLOW_EMAIL;
const SPENDFLOW_PASSWORD = process.env.SPENDFLOW_PASSWORD;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    "[spendflow-mcp] Missing SUPABASE_URL and SUPABASE_ANON_KEY environment variables."
  );
  process.exit(1);
}

let cachedClient = null;
let cachedUser = null;

async function getAuthedClient() {
  if (cachedClient && cachedUser) {
    const { data } = await cachedClient.auth.getUser();
    if (data?.user) {
      return { supabase: cachedClient, user: data.user };
    }
    cachedClient = null;
    cachedUser = null;
  }

  if (!SPENDFLOW_EMAIL || !SPENDFLOW_PASSWORD) {
    throw new Error(
      "Missing SPENDFLOW_EMAIL and SPENDFLOW_PASSWORD environment variables."
    );
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: true },
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: SPENDFLOW_EMAIL,
    password: SPENDFLOW_PASSWORD,
  });

  if (error || !data?.user) {
    throw new Error(
      `Supabase sign-in failed: ${error?.message ?? "Unknown error"}`
    );
  }

  cachedClient = supabase;
  cachedUser = data.user;
  return { supabase, user: data.user };
}

function ok(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}

function fail(message) {
  return {
    isError: true,
    content: [{ type: "text", text: `Error: ${message}` }],
  };
}

function getMonthRange(monthKey) {
  const safe =
    monthKey && /^\d{4}-\d{2}$/.test(monthKey)
      ? monthKey
      : new Date().toISOString().slice(0, 7);
  const [y, m] = safe.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    monthKey: safe,
    monthStart: `${safe}-01`,
    monthEnd: `${safe}-${String(lastDay).padStart(2, "0")}`,
  };
}

function advanceDate(dateStr, frequency) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (frequency === "daily") dt.setUTCDate(dt.getUTCDate() + 1);
  else if (frequency === "weekly") dt.setUTCDate(dt.getUTCDate() + 7);
  else if (frequency === "monthly") dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (frequency === "yearly") dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt.toISOString().slice(0, 10);
}

async function resolveAccountId(supabase, userId, accountId, accountName) {
  if (accountId) return accountId;
  const { data: accounts, error } = await supabase
    .from("accounts")
    .select("id, name")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error || !accounts?.length) {
    throw new Error(error?.message ?? "No accounts found. Create one first.");
  }
  if (!accountName) return accounts[0].id;
  const found = accounts.find(
    (a) => a.name.toLowerCase() === accountName.trim().toLowerCase()
  );
  if (!found) {
    throw new Error(
      `Account "${accountName}" not found. Available: ${accounts.map((a) => a.name).join(", ")}`
    );
  }
  return found.id;
}

async function resolveCategoryId(
  supabase,
  userId,
  type,
  categoryId,
  categoryName
) {
  if (categoryId) return categoryId;
  if (!categoryName) return null;
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name, type")
    .eq("user_id", userId)
    .eq("type", type);
  const found = (categories ?? []).find(
    (c) => c.name.toLowerCase() === categoryName.trim().toLowerCase()
  );
  return found?.id ?? null;
}

// ---------------------------------------------------------------------------
// MCP Server Definition
// ---------------------------------------------------------------------------
const server = new McpServer({
  name: "spendflow",
  version: "1.0.0",
});

// 1. Dashboard summary
server.tool(
  "get_dashboard_summary",
  "Get monthly income, expenses, net balance, savings rate, category breakdown, and budget progress.",
  {
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional()
      .describe("Month in YYYY-MM format (defaults to current month)."),
  },
  async ({ month }) => {
    try {
      const { supabase, user } = await getAuthedClient();
      const { monthKey, monthStart, monthEnd } = getMonthRange(month);

      const [profileRes, txRes, budgetRes, catRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, currency, role")
          .eq("id", user.id)
          .single(),
        supabase
          .from("transactions")
          .select("type, amount, category_id")
          .eq("user_id", user.id)
          .gte("transaction_date", monthStart)
          .lte("transaction_date", monthEnd),
        supabase
          .from("budgets")
          .select("category_id, amount_limit")
          .eq("user_id", user.id)
          .eq("month", monthStart),
        supabase
          .from("categories")
          .select("id, name")
          .eq("user_id", user.id),
      ]);

      const catNames = new Map((catRes.data ?? []).map((c) => [c.id, c.name]));
      let income = 0;
      let expense = 0;
      const spentByCat = new Map();

      for (const tx of txRes.data ?? []) {
        const amt = Number(tx.amount);
        if (tx.type === "income") {
          income += amt;
        } else {
          expense += amt;
          const k = tx.category_id ?? "uncategorized";
          spentByCat.set(k, (spentByCat.get(k) ?? 0) + amt);
        }
      }

      const categoryBreakdown = Array.from(spentByCat.entries())
        .map(([id, amount]) => ({
          category: id === "uncategorized" ? "Uncategorized" : catNames.get(id) ?? "Unknown",
          amount: Number(amount.toFixed(2)),
        }))
        .sort((a, b) => b.amount - a.amount);

      const budgets = (budgetRes.data ?? []).map((b) => {
        const limit = Number(b.amount_limit);
        const spent = spentByCat.get(b.category_id) ?? 0;
        return {
          category: catNames.get(b.category_id) ?? "Category",
          limit,
          spent: Number(spent.toFixed(2)),
          remaining: Number((limit - spent).toFixed(2)),
          percentage: limit > 0 ? Number(((spent / limit) * 100).toFixed(1)) : 0,
        };
      });

      const net = income - expense;
      return ok({
        month: monthKey,
        currency: profileRes.data?.currency ?? "INR",
        total_income: Number(income.toFixed(2)),
        total_expense: Number(expense.toFixed(2)),
        net_balance: Number(net.toFixed(2)),
        savings_rate_pct: income > 0 ? Number(((net / income) * 100).toFixed(1)) : 0,
        category_breakdown: categoryBreakdown,
        budgets,
      });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 2. List transactions
server.tool(
  "list_transactions",
  "Search and filter the signed-in user's transactions.",
  {
    q: z.string().optional().describe("Search text in description."),
    type: z.enum(["income", "expense"]).optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    limit: z.number().int().min(1).max(200).default(25),
  },
  async ({ q, type, from, to, limit }) => {
    try {
      const { supabase, user } = await getAuthedClient();
      let query = supabase
        .from("transactions")
        .select("id, transaction_date, type, amount, description, categories(name), accounts(name)")
        .eq("user_id", user.id)
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);

      if (type) query = query.eq("type", type);
      if (from) query = query.gte("transaction_date", from);
      if (to) query = query.lte("transaction_date", to);
      if (q) query = query.ilike("description", `%${q}%`);

      const { data, error } = await query;
      if (error) return fail(error.message);
      return ok({ count: data.length, transactions: data });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 3. Add transaction
server.tool(
  "add_transaction",
  "Create a new income or expense transaction. You can pass account_name/category_name or exact UUIDs.",
  {
    type: z.enum(["income", "expense"]),
    amount: z.number().positive(),
    description: z.string().max(240).optional(),
    transaction_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("YYYY-MM-DD (defaults to today)."),
    account_id: z.string().uuid().optional(),
    account_name: z.string().optional(),
    category_id: z.string().uuid().optional(),
    category_name: z.string().optional(),
  },
  async (input) => {
    try {
      const { supabase, user } = await getAuthedClient();
      const accountId = await resolveAccountId(
        supabase,
        user.id,
        input.account_id,
        input.account_name
      );
      const categoryId = await resolveCategoryId(
        supabase,
        user.id,
        input.type,
        input.category_id,
        input.category_name
      );
      const date = input.transaction_date ?? new Date().toISOString().slice(0, 10);

      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: user.id,
          type: input.type,
          amount: input.amount,
          account_id: accountId,
          category_id: categoryId,
          transaction_date: date,
          description: input.description ?? null,
        })
        .select("id, transaction_date, type, amount, description")
        .single();

      if (error) return fail(error.message);
      return ok({ created: data });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 4. Delete transaction
server.tool(
  "delete_transaction",
  "Delete a transaction belonging to the signed-in user by UUID.",
  { id: z.string().uuid() },
  async ({ id }) => {
    try {
      const { supabase, user } = await getAuthedClient();
      const { error } = await supabase
        .from("transactions")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return fail(error.message);
      return ok({ deleted: true, id });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 5. List accounts with live balances (including transfers)
server.tool(
  "list_accounts",
  "List all accounts/wallets with live calculated balances (opening balance + transactions + transfers).",
  {},
  async () => {
    try {
      const { supabase, user } = await getAuthedClient();
      const [accRes, txRes, trRes] = await Promise.all([
        supabase
          .from("accounts")
          .select("id, name, type, opening_balance")
          .eq("user_id", user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("transactions")
          .select("account_id, type, amount")
          .eq("user_id", user.id),
        supabase
          .from("transfers")
          .select("from_account_id, to_account_id, amount")
          .eq("user_id", user.id),
      ]);

      if (accRes.error) return fail(accRes.error.message);
      const deltas = new Map();
      for (const tx of txRes.data ?? []) {
        const amt = Number(tx.amount);
        deltas.set(
          tx.account_id,
          (deltas.get(tx.account_id) ?? 0) + (tx.type === "income" ? amt : -amt)
        );
      }
      for (const tr of trRes.data ?? []) {
        const amt = Number(tr.amount);
        deltas.set(
          tr.from_account_id,
          (deltas.get(tr.from_account_id) ?? 0) - amt
        );
        deltas.set(tr.to_account_id, (deltas.get(tr.to_account_id) ?? 0) + amt);
      }

      const accounts = (accRes.data ?? []).map((a) => ({
        ...a,
        opening_balance: Number(a.opening_balance),
        current_balance: Number(
          (Number(a.opening_balance) + (deltas.get(a.id) ?? 0)).toFixed(2)
        ),
      }));
      return ok({ accounts });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 6. Create account
server.tool(
  "create_account",
  "Create a new bank, cash, credit_card, or wallet account.",
  {
    name: z.string().min(1).max(60),
    type: z.enum(["cash", "bank", "credit_card", "wallet"]),
    opening_balance: z.number().default(0),
  },
  async ({ name, type, opening_balance }) => {
    try {
      const { supabase, user } = await getAuthedClient();
      const { data, error } = await supabase
        .from("accounts")
        .insert({ user_id: user.id, name, type, opening_balance })
        .select("*")
        .single();
      if (error) return fail(error.message);
      return ok({ created: data });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 7. Create transfer
server.tool(
  "create_transfer",
  "Record an internal transfer between two accounts (excluded from income/expense charts).",
  {
    from_account_name: z.string().optional(),
    to_account_name: z.string().optional(),
    from_account_id: z.string().uuid().optional(),
    to_account_id: z.string().uuid().optional(),
    amount: z.number().positive(),
    transfer_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    description: z.string().max(240).optional(),
  },
  async (input) => {
    try {
      const { supabase, user } = await getAuthedClient();
      const fromId = await resolveAccountId(
        supabase,
        user.id,
        input.from_account_id,
        input.from_account_name
      );
      const toId = await resolveAccountId(
        supabase,
        user.id,
        input.to_account_id,
        input.to_account_name
      );
      if (fromId === toId) {
        return fail("Source and destination accounts must be different.");
      }

      const { data, error } = await supabase
        .from("transfers")
        .insert({
          user_id: user.id,
          from_account_id: fromId,
          to_account_id: toId,
          amount: input.amount,
          transfer_date: input.transfer_date ?? new Date().toISOString().slice(0, 10),
          description: input.description ?? null,
        })
        .select("*")
        .single();
      if (error) return fail(error.message);
      return ok({ created: data });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 8. List categories
server.tool(
  "list_categories",
  "List all income and expense categories for the signed-in user.",
  { type: z.enum(["income", "expense"]).optional() },
  async ({ type }) => {
    try {
      const { supabase, user } = await getAuthedClient();
      let query = supabase
        .from("categories")
        .select("id, name, type, color, icon")
        .eq("user_id", user.id)
        .order("type")
        .order("name");
      if (type) query = query.eq("type", type);
      const { data, error } = await query;
      if (error) return fail(error.message);
      return ok({ categories: data });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 9. List & set budgets
server.tool(
  "set_budget",
  "Create or update a monthly budget limit for an expense category.",
  {
    category_name: z.string().optional(),
    category_id: z.string().uuid().optional(),
    month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    amount_limit: z.number().positive(),
  },
  async ({ category_name, category_id, month, amount_limit }) => {
    try {
      const { supabase, user } = await getAuthedClient();
      const resolvedCat = await resolveCategoryId(
        supabase,
        user.id,
        "expense",
        category_id,
        category_name
      );
      if (!resolvedCat) {
        return fail("Expense category not found.");
      }
      const { monthStart } = getMonthRange(month);
      const { data, error } = await supabase
        .from("budgets")
        .upsert(
          {
            user_id: user.id,
            category_id: resolvedCat,
            month: monthStart,
            amount_limit,
          },
          { onConflict: "user_id,category_id,month" }
        )
        .select("*")
        .single();
      if (error) return fail(error.message);
      return ok({ budget: data });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 10. Recurring rules: list & post due
server.tool(
  "list_recurring",
  "List recurring transactions & subscriptions with active and due status.",
  {},
  async () => {
    try {
      const { supabase, user } = await getAuthedClient();
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("recurring_transactions")
        .select("id, description, type, amount, frequency, next_run_date, is_active, accounts(name), categories(name)")
        .eq("user_id", user.id)
        .order("next_run_date", { ascending: true });
      if (error) return fail(error.message);
      return ok({
        rules: (data ?? []).map((r) => ({
          ...r,
          is_due: r.is_active && r.next_run_date <= today,
        })),
      });
    } catch (err) {
      return fail(err.message);
    }
  }
);

server.tool(
  "post_due_recurring",
  "Post all active due recurring transactions (next_run_date <= today) into transactions.",
  {},
  async () => {
    try {
      const { supabase, user } = await getAuthedClient();
      const today = new Date().toISOString().slice(0, 10);
      const { data: rules, error } = await supabase
        .from("recurring_transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .lte("next_run_date", today);

      if (error) return fail(error.message);
      let createdCount = 0;

      for (const rule of rules ?? []) {
        let runDate = rule.next_run_date;
        let loops = 0;
        const rows = [];
        while (runDate <= today && loops < 12) {
          rows.push({
            user_id: user.id,
            account_id: rule.account_id,
            category_id: rule.category_id,
            type: rule.type,
            amount: Number(rule.amount),
            transaction_date: runDate,
            description: `${rule.description} (Recurring)`,
          });
          runDate = advanceDate(runDate, rule.frequency);
          loops += 1;
        }
        if (rows.length > 0) {
          const ins = await supabase.from("transactions").insert(rows);
          if (ins.error) return fail(ins.error.message);
          const upd = await supabase
            .from("recurring_transactions")
            .update({ next_run_date: runDate })
            .eq("id", rule.id)
            .eq("user_id", user.id);
          if (upd.error) return fail(upd.error.message);
          createdCount += rows.length;
        }
      }

      return ok({ created_count: createdCount });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// 11. Super Admin Overview (strict role check + RLS)
server.tool(
  "admin_get_overview",
  "Super Admin only: return platform-wide user, account, budget, transfer, recurring, and transaction counts.",
  {},
  async () => {
    try {
      const { supabase, user } = await getAuthedClient();
      const { data: me } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (me?.role !== "super_admin") {
        return fail("Forbidden: super_admin role required.");
      }

      const [profiles, accounts, transactions, budgets, recurring, transfers] =
        await Promise.all([
          supabase.from("profiles").select("id, email, full_name, role, currency, created_at"),
          supabase.from("accounts").select("id", { count: "exact", head: true }),
          supabase.from("transactions").select("id", { count: "exact", head: true }),
          supabase.from("budgets").select("id", { count: "exact", head: true }),
          supabase.from("recurring_transactions").select("id", { count: "exact", head: true }),
          supabase.from("transfers").select("id", { count: "exact", head: true }),
        ]);

      return ok({
        counts: {
          users: profiles.data?.length ?? 0,
          accounts: accounts.count ?? 0,
          transactions: transactions.count ?? 0,
          budgets: budgets.count ?? 0,
          recurring_rules: recurring.count ?? 0,
          transfers: transfers.count ?? 0,
        },
        users: profiles.data ?? [],
      });
    } catch (err) {
      return fail(err.message);
    }
  }
);

// ---------------------------------------------------------------------------
// Start stdio transport
// ---------------------------------------------------------------------------
const transport = new StdioServerTransport();
await server.connect(transport);
