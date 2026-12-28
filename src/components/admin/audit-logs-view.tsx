"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  PencilLine,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type { AuditAction, AuditLog } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
} from "@/components/ui/primitives";

export interface AuditUserOption {
  id: string;
  label: string;
}

const ENTITY_OPTIONS = [
  { value: "auth_users", label: "Auth / Login" },
  { value: "profiles", label: "Profiles" },
  { value: "transactions", label: "Transactions" },
  { value: "accounts", label: "Accounts" },
  { value: "budgets", label: "Budgets" },
  { value: "categories", label: "Categories" },
  { value: "recurring_transactions", label: "Recurring" },
  { value: "transfers", label: "Transfers" },
];

const ACTION_META: Record<
  AuditAction,
  { label: string; variant: "income" | "primary" | "expense" | "warning" | "neutral" }
> = {
  INSERT: { label: "Created", variant: "income" },
  UPDATE: { label: "Updated", variant: "primary" },
  DELETE: { label: "Deleted", variant: "expense" },
  SIGN_UP: { label: "Signed up", variant: "income" },
  SIGN_IN: { label: "Signed in", variant: "primary" },
  EMAIL_CONFIRMED: { label: "Email verified", variant: "income" },
  PASSWORD_CHANGE: { label: "Password changed", variant: "warning" },
  AUTH_UPDATE: { label: "Auth updated", variant: "warning" },
};

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AuditLogsView({
  logs,
  totalMatching,
  page,
  pageSize,
  errorMessage,
  counts,
  users,
  initialFilters,
}: {
  logs: AuditLog[];
  totalMatching: number;
  page: number;
  pageSize: number;
  errorMessage: string | null;
  counts: {
    total: number;
    authEvents: number;
    updates: number;
    deletes: number;
  };
  users: AuditUserOption[];
  initialFilters: {
    q: string;
    action: string;
    entity: string;
    user: string;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
  const hasFilters = Boolean(
    initialFilters.q ||
      initialFilters.action ||
      initialFilters.entity ||
      initialFilters.user
  );

  const updateQuery = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (val) params.set(key, val);
      else params.delete(key);
    });
    if (!("page" in updates)) {
      params.delete("page");
    }
    router.push(`/admin/audit-logs?${params.toString()}`);
  };

  const clearFilters = () => {
    setSearchInput("");
    router.push("/admin/audit-logs");
  };

  const entityLabel = (value: string) =>
    ENTITY_OPTIONS.find((e) => e.value === value)?.label ?? value;

  const selectedUserLabel = initialFilters.user
    ? users.find((u) => u.id === initialFilters.user)?.label
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Audit Logs
            </h1>
            <Badge variant="primary">
              <ShieldCheck className="mr-1 h-3 w-3" />
              Read-Only
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Complete user history: signups, sign-ins, email verification, password updates, and all data changes.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin
        </Link>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-expense/25 bg-expense-soft px-4 py-3 text-sm font-medium text-expense">
          Failed to load audit logs: {errorMessage}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {[
          { label: "Total Events", value: counts.total, icon: Activity, tone: "text-primary" },
          { label: "Auth & Logins", value: counts.authEvents, icon: UserCheck, tone: "text-income" },
          { label: "Updated", value: counts.updates, icon: PencilLine, tone: "text-primary" },
          { label: "Deleted", value: counts.deletes, icon: Trash2, tone: "text-expense" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="min-w-0 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {label}
              </span>
              <Icon className={`h-4 w-4 shrink-0 ${tone}`} />
            </div>
            <p className="mt-2 text-xl font-extrabold text-foreground tabular-nums sm:text-2xl">
              {value}
            </p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-3.5 sm:p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <form
            className="relative sm:col-span-2 lg:col-span-4"
            onSubmit={(e) => {
              e.preventDefault();
              updateQuery({ q: searchInput.trim() });
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search summary or email..."
              className="pl-9"
            />
          </form>

          <div className="lg:col-span-3">
            <Select
              value={initialFilters.user}
              onChange={(e) => updateQuery({ user: e.target.value })}
              aria-label="Filter by user"
            >
              <option value="">All users</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="lg:col-span-2">
            <Select
              value={initialFilters.entity}
              onChange={(e) => updateQuery({ entity: e.target.value })}
              aria-label="Filter by entity"
            >
              <option value="">All entities</option>
              {ENTITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="lg:col-span-3">
            <Select
              value={initialFilters.action}
              onChange={(e) => updateQuery({ action: e.target.value })}
              aria-label="Filter by action"
            >
              <option value="">All actions</option>
              <option value="SIGN_UP">Signed up</option>
              <option value="SIGN_IN">Signed in</option>
              <option value="EMAIL_CONFIRMED">Email verified</option>
              <option value="PASSWORD_CHANGE">Password changed</option>
              <option value="AUTH_UPDATE">Auth updated</option>
              <option value="INSERT">Created (INSERT)</option>
              <option value="UPDATE">Updated (UPDATE)</option>
              <option value="DELETE">Deleted (DELETE)</option>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {totalMatching} {totalMatching === 1 ? "event" : "events"} matching
              filters
            </span>
            {selectedUserLabel && (
              <Badge variant="primary" className="gap-1">
                {selectedUserLabel}
                <button
                  type="button"
                  onClick={() => updateQuery({ user: "" })}
                  aria-label="Clear user filter"
                  className="cursor-pointer hover:opacity-75"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {/* Logs table */}
      {logs.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title={hasFilters ? "No matching audit logs" : "No audit events recorded yet"}
          description={
            hasFilters
              ? "Try clearing or adjusting your filters."
              : "Every signup, sign-in, email verification, password change, and data mutation appears here automatically."
          }
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  <th className="px-4 py-3.5 sm:px-5">Time</th>
                  <th className="px-4 py-3.5 sm:px-5">User / Actor</th>
                  <th className="px-4 py-3.5 sm:px-5">Action</th>
                  <th className="px-4 py-3.5 sm:px-5">Entity</th>
                  <th className="px-4 py-3.5 sm:px-5">Summary</th>
                  <th className="px-4 py-3.5 text-right sm:px-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => {
                  const meta = ACTION_META[log.action] ?? {
                    label: log.action,
                    variant: "neutral" as const,
                  };
                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground tabular-nums sm:px-5">
                        {formatTimestamp(log.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs sm:px-5">
                        <span className="font-semibold text-foreground">
                          {log.actor_email || "System / Trigger"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        <Badge>{entityLabel(log.entity_type)}</Badge>
                      </td>
                      <td className="min-w-[14rem] px-4 py-3.5 text-xs text-foreground/90 sm:px-5 sm:text-sm">
                        {log.summary}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedLog(log)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 sm:px-5">
              <p className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateQuery({ page: String(page - 1) })}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => updateQuery({ page: String(page + 1) })}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Payload Inspection Modal */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Event Details"
        description={selectedLog?.summary}
        maxWidth="max-w-3xl"
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/40 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-muted-foreground">Timestamp</p>
                <p className="mt-0.5 font-medium text-foreground tabular-nums">
                  {formatTimestamp(selectedLog.created_at)}
                </p>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">User / Actor</p>
                <p className="mt-0.5 break-all font-medium text-foreground">
                  {selectedLog.actor_email || "System / Trigger"}
                </p>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Action &amp; Entity</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge variant={ACTION_META[selectedLog.action]?.variant ?? "neutral"}>
                    {selectedLog.action}
                  </Badge>
                  <Badge>{entityLabel(selectedLog.entity_type)}</Badge>
                </div>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Record ID</p>
                <p className="mt-0.5 break-all font-mono text-[0.6875rem] text-foreground">
                  {selectedLog.entity_id ?? "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                  Before (old_data)
                </p>
                <pre className="max-h-[18rem] overflow-auto rounded-xl border border-border bg-muted/60 p-3 font-mono text-[0.6875rem] leading-relaxed text-foreground">
                  {selectedLog.old_data
                    ? JSON.stringify(selectedLog.old_data, null, 2)
                    : "null"}
                </pre>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                  After (new_data)
                </p>
                <pre className="max-h-[18rem] overflow-auto rounded-xl border border-border bg-muted/60 p-3 font-mono text-[0.6875rem] leading-relaxed text-foreground">
                  {selectedLog.new_data
                    ? JSON.stringify(selectedLog.new_data, null, 2)
                    : "null"}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
