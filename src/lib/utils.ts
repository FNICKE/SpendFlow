import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO, startOfMonth, endOfMonth, subMonths } from "date-fns";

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

export function getMonthKey(date = new Date()): string {
  return format(date, "yyyy-MM");
}

export function getMonthRange(monthKey?: string): {
  monthKey: string;
  monthStart: string;
  monthEnd: string;
  label: string;
} {
  const safeKey =
    monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : getMonthKey();
  const baseDate = parseISO(`${safeKey}-01`);
  return {
    monthKey: safeKey,
    monthStart: format(startOfMonth(baseDate), "yyyy-MM-dd"),
    monthEnd: format(endOfMonth(baseDate), "yyyy-MM-dd"),
    label: format(baseDate, "MMMM yyyy"),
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
