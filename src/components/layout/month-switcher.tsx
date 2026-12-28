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
    <div className="editorial-card inline-flex items-center gap-1 rounded-full p-1">
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-full"
        onClick={() => navigate(subMonths(current, 1))}
        aria-label="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <span className="min-w-[7.75rem] text-center text-xs font-semibold text-foreground sm:min-w-[8.75rem] sm:text-sm">
        {label}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-full"
        onClick={() => navigate(addMonths(current, 1))}
        aria-label="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
