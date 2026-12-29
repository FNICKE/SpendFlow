import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  subMonths,
  subDays,
  setDate,
} from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CURRENCY_LOCALE: Record<string, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  JPY: "ja-JP",
  CAD: "en-CA",
  AUD: "en-AU",
};

export function formatCurrency(amount: number, currency = "INR"): string {
  const locale = CURRENCY_LOCALE[currency] ?? "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "JPY" ? 0 : 2,
    minimumFractionDigits: currency === "JPY" ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactCurrency(amount: number, currency = "INR"): string {
  const locale = CURRENCY_LOCALE[currency] ?? "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

export function getLocalTodayString(date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

export function getMonthKey(date = new Date()): string {
  return format(date, "yyyy-MM");
}

export function getCycleKeyForDate(date = new Date(), cycleStartDay = 1): string {
  const safeDay = Math.min(28, Math.max(1, Math.trunc(cycleStartDay || 1)));
  if (safeDay > 1 && date.getDate() >= safeDay) {
    return format(new Date(date.getFullYear(), date.getMonth() + 1, 1), "yyyy-MM");
  }
  return format(date, "yyyy-MM");
}

export function getMonthRange(
  monthKey?: string,
  cycleStartDay = 1
): {
  monthKey: string;
  budgetMonth: string;
  monthStart: string;
  monthEnd: string;
  label: string;
} {
  const safeDay = Math.min(28, Math.max(1, Math.trunc(cycleStartDay || 1)));
  const safeKey =
    monthKey && /^\d{4}-\d{2}$/.test(monthKey)
      ? monthKey
      : getCycleKeyForDate(new Date(), safeDay);
  const baseDate = parseISO(`${safeKey}-01`);

  if (safeDay <= 1) {
    return {
      monthKey: safeKey,
      budgetMonth: `${safeKey}-01`,
      monthStart: format(startOfMonth(baseDate), "yyyy-MM-dd"),
      monthEnd: format(endOfMonth(baseDate), "yyyy-MM-dd"),
      label: format(baseDate, "MMMM yyyy"),
    };
  }

  const cycleStart = setDate(subMonths(baseDate, 1), safeDay);
  const cycleEnd = subDays(setDate(baseDate, safeDay), 1);
  const sameYear = cycleStart.getFullYear() === cycleEnd.getFullYear();

  return {
    monthKey: safeKey,
    budgetMonth: `${safeKey}-01`,
    monthStart: format(cycleStart, "yyyy-MM-dd"),
    monthEnd: format(cycleEnd, "yyyy-MM-dd"),
    label: sameYear
      ? `${format(cycleStart, "d MMM")} – ${format(cycleEnd, "d MMM yyyy")}`
      : `${format(cycleStart, "d MMM yyyy")} – ${format(cycleEnd, "d MMM yyyy")}`,
  };
}

export function getRecentMonthKeys(monthKey: string, count = 6): string[] {
  const baseDate = parseISO(`${monthKey}-01`);
  return Array.from({ length: count }, (_, idx) =>
    format(subMonths(baseDate, count - 1 - idx), "yyyy-MM")
  );
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  let str = value == null ? "" : String(value);
  // Prevent CSV / spreadsheet formula injection (Excel, Google Sheets, LibreOffice)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
