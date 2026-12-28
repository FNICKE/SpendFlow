import { AlertTriangle, Database, KeyRound, Terminal } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export function SetupBanner() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-16 dark:bg-slate-950">
      <div className="mx-auto max-w-2xl">
        <Card className="p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Connect your Supabase project to get started
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                The Expense Tracker app is ready, but your Supabase environment
                variables are not configured yet.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="flex gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  1. Run the SQL migration in Supabase
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  Open your Supabase Dashboard &rarr;{" "}
                  <span className="font-medium">SQL Editor</span> and run{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                    supabase/migrations/0001_init.sql
                  </code>
                  . This creates all tables, triggers, default starter categories,
                  RLS policies, and the private{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                    receipts
                  </code>{" "}
                  storage bucket.
                </p>
              </div>
            </div>

            <div className="flex gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="text-sm w-full">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  2. Copy{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                    .env.example
                  </code>{" "}
                  to{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                    .env.local
                  </code>
                </p>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key`}
                </pre>
              </div>
            </div>

            <div className="flex gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <Terminal className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  3. Restart the Next.js dev server
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  Stop and re-run{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">
                    npm run dev
                  </code>{" "}
                  so Next.js picks up your new credentials.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
