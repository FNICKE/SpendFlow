"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { addMonths, format, parseISO, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/primitives";

export function MonthSwitcher({ monthKey }: { monthKey: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const current = parseISO(`${monthKey}-01`);
  const label = format(current, "MMMM yyyy");

  const navigate = (nextDate: Date) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("month", format(nextDate, "yyyy-MM"));
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => navigate(subMonths(current, 1))}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-[132px] text-center text-sm font-semibold text-slate-900 dark:text-slate-100">
        {label}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => navigate(addMonths(current, 1))}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
