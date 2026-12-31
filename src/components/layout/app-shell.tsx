"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  Repeat,
  Settings,
  ShieldCheck,
  Tags,
  Wallet,
  X,
} from "lucide-react";
import { signOut } from "@/actions/auth";
import type { Account, Category, CurrencyCode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import {
  LanguageSwitcher,
  useLanguage,
  type TranslationKey,
} from "@/lib/i18n";
import {
  SpendFlowAssistant,
  assistantStorageKey,
} from "@/components/chat/spendflow-assistant";
import { TransactionModal } from "@/components/transactions/transaction-modal";

const NAV_ITEMS: { href: string; labelKey: TranslationKey; icon: typeof LayoutDashboard }[] = [
  { href: "/dashboard", labelKey: "navDashboard", icon: LayoutDashboard },
  { href: "/transactions", labelKey: "navTransactions", icon: ArrowLeftRight },
  { href: "/calendar", labelKey: "navCalendar", icon: Calendar },
  { href: "/recurring", labelKey: "navRecurring", icon: Repeat },
  { href: "/budgets", labelKey: "navBudgets", icon: PiggyBank },
  { href: "/accounts", labelKey: "navAccounts", icon: CreditCard },
  { href: "/reports", labelKey: "navReports", icon: BarChart3 },
  { href: "/categories", labelKey: "navCategories", icon: Tags },
  { href: "/settings", labelKey: "navSettings", icon: Settings },
];

export function AppShell({
  userId,
  userEmail,
  fullName,
  isSuperAdmin,
  currency,
  accounts,
  categories,
  children,
}: {
  userId: string;
  userEmail: string;
  fullName: string;
  isSuperAdmin: boolean;
  currency: CurrencyCode;
  accounts: Account[];
  categories: Category[];
  children: React.ReactNode;
}) {
  const clearAssistantStorage = () => {
    try {
      sessionStorage.removeItem(assistantStorageKey(userId));
      sessionStorage.removeItem("spendflow-assistant-history");
    } catch {
      // ignore
    }
  };
  const pathname = usePathname();
  const { t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const initials = fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems = isSuperAdmin
    ? [
        ...NAV_ITEMS,
        { href: "/admin", labelKey: "navAdmin" as TranslationKey, icon: ShieldCheck },
        { href: "/admin/audit-logs", labelKey: "navAuditLogs" as TranslationKey, icon: Activity },
      ]
    : NAV_ITEMS;

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1">
      {navItems.map(({ href, labelKey, icon: Icon }) => {
        const active =
          href === "/admin"
            ? pathname === "/admin"
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
              active
                ? "bg-primary-soft text-primary-soft-fg font-semibold"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {t(labelKey)}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-sidebar lg:flex">
        <div className="flex h-18 items-center gap-3 px-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-foreground leading-none">
              SpendFlow
            </span>
            <span className="mt-0.5 block text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {t("brandSub")}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-5 pt-2">
          <Button
            className="mb-5 w-full shadow-sm"
            size="lg"
            onClick={() => setAddModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            {t("addTransaction")}
          </Button>
          {renderNavLinks()}
        </div>

        <div className="space-y-2 border-t border-border p-4">
          <LanguageSwitcher compact />
          <ThemeToggle />
          <div className="flex items-center gap-3 rounded-2xl bg-muted/65 p-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-xs font-bold text-primary-foreground">
              {initials || "U"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {fullName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {userEmail}
              </p>
            </div>
          </div>
          <form action={signOut} onSubmit={clearAssistantStorage}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground hover:bg-expense-soft hover:text-expense"
            >
              <LogOut className="h-4 w-4" />
              {t("signOut")}
            </Button>
          </form>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#171717]/45 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[min(18rem,85vw)] flex-col border-r border-border bg-sidebar shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Wallet className="h-4 w-4" />
                </span>
                <span className="text-base font-extrabold tracking-tight text-foreground">
                  SpendFlow
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              {renderNavLinks(() => setSidebarOpen(false))}
            </div>

            <div className="space-y-2 border-t border-border p-4">
              <LanguageSwitcher compact />
              <ThemeToggle />
              <div className="px-2 pt-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {fullName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {userEmail}
                </p>
              </div>
              <form action={signOut} onSubmit={clearAssistantStorage}>
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="w-full justify-center"
                >
                  <LogOut className="h-4 w-4" />
                  {t("signOut")}
                </Button>
              </form>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-sidebar/90 px-3 backdrop-blur-md sm:px-4 lg:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="truncate text-base font-extrabold tracking-tight text-foreground">
              SpendFlow
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle compact />
            <Button size="sm" onClick={() => setAddModalOpen(true)}>
              <Plus className="h-4 w-4" />
              <span className="hidden min-[22.5rem]:inline">Add</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <TransactionModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        accounts={accounts}
        categories={categories}
        currency={currency}
      />

      <SpendFlowAssistant
        userId={userId}
        firstName={fullName.split(" ")[0] || "there"}
      />
    </div>
  );
}
