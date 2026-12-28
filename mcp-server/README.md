# SpendFlow MCP Server

A **Model Context Protocol (MCP)** server (`stdio` transport) that lets AI clients (Antigravity, Claude Desktop, Cursor, VS Code MCP) query and manage your **SpendFlow Expense Tracker** directly through Supabase — with **full PostgreSQL Row Level Security (RLS)** enforced.

## Tools Included (12)

| Tool | Purpose |
| :--- | :--- |
| `get_dashboard_summary` | Monthly income, expenses, net balance, savings rate, category breakdown & budget progress |
| `list_transactions` | Search & filter transactions by text, type, date range, and limit |
| `add_transaction` | Add income/expense (accepts friendly account/category names or UUIDs) |
| `delete_transaction` | Delete a transaction owned by the signed-in user |
| `list_accounts` | List all accounts with live balances (opening + transactions + transfers) |
| `create_account` | Create a new bank/cash/credit_card/wallet account |
| `create_transfer` | Record an internal account-to-account transfer (excluded from income/expense) |
| `list_categories` | List income and expense categories |
| `set_budget` | Create or update a monthly budget limit for an expense category |
| `list_recurring` | List recurring rules & subscriptions with `is_due` flag |
| `post_due_recurring` | Post all due recurring entries into `transactions` and advance `next_run_date` |
| `admin_get_overview` | **Super Admin only** — platform-wide counts & users list (`403`/error for regular users) |

## Setup

### 1. Install dependencies
```cmd
cd /d "C:\Grabodo\Expence Tracker\mcp-server"
npm install
```

### 2. Add to your MCP client config (Antigravity / Claude Desktop / Cursor)

```json
{
  "mcpServers": {
    "spendflow": {
      "command": "node",
      "args": ["C:/Grabodo/Expence Tracker/mcp-server/src/index.js"],
      "env": {
        "SUPABASE_URL": "https://your-project-ref.supabase.co",
        "SUPABASE_ANON_KEY": "your-publishable-or-anon-key",
        "SPENDFLOW_EMAIL": "your-real-email@gmail.com",
        "SPENDFLOW_PASSWORD": "your-password"
      }
    }
  }
}
```

### 3. Security Notes
- Never commit real credentials or `mcp-server/.env` to Git (already ignored in root `.gitignore`).
- Every tool runs as the signed-in SpendFlow user via `signInWithPassword`, so **PostgreSQL RLS enforces strict per-user isolation automatically**.
- If the user has **TOTP 2FA** enabled, use a dedicated app account without 2FA for automated MCP access (or note `admin_get_overview` only works for `super_admin` accounts).
- Only use `SPENDFLOW_PASSWORD` inside your local MCP client config — never paste it into public repos or shared files.

## Example Prompts After Connecting
- *"Show my SpendFlow dashboard summary for this month."*
- *"Add an expense of 450 for Coffee & Snacks from Main Bank under Food & Dining."*
- *"Transfer 5000 from Main Bank to Cash Wallet."*
- *"Post any due recurring transactions."*
- *"Show my account balances."*
