import type { CurrencyCode } from "./types";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
];

// Approximate USD-based fallback rates used only if both live FX APIs are unreachable
const FALLBACK_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 85.0,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 155.0,
  CAD: 1.4,
  AUD: 1.54,
};

export interface ExchangeRateResult {
  from: CurrencyCode;
  to: CurrencyCode;
  rate: number;
  source: "live" | "fallback";
  updatedAt: string;
}

export function isSupportedCurrency(value: string): value is CurrencyCode {
  return (SUPPORTED_CURRENCIES as string[]).includes(value);
}

/**
 * Fetches live exchange rate between two SpendFlow currencies.
 * Primary: Frankfurter (European Central Bank, free, no API key).
 * Secondary: open.er-api.com.
 * Tertiary: safe approximate USD cross-rates (labeled source="fallback").
 */
export async function getExchangeRate(
  from: CurrencyCode,
  to: CurrencyCode
): Promise<ExchangeRateResult> {
  const nowIso = new Date().toISOString();
  if (from === to) {
    return { from, to, rate: 1, source: "live", updatedAt: nowIso };
  }

  // 1. Primary: Frankfurter (ECB)
  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}`,
      { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        date?: string;
        rates?: Record<string, number>;
      };
      const rate = data.rates?.[to];
      if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
        return {
          from,
          to,
          rate: Number(rate.toFixed(6)),
          source: "live",
          updatedAt: data.date ? `${data.date}T00:00:00.000Z` : nowIso,
        };
      }
    }
  } catch {
    // Try secondary source
  }

  // 2. Secondary: open.er-api.com
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${from}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        time_last_update_utc?: string;
        rates?: Record<string, number>;
      };
      const rate = data.rates?.[to];
      if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
        return {
          from,
          to,
          rate: Number(rate.toFixed(6)),
          source: "live",
          updatedAt: data.time_last_update_utc
            ? new Date(data.time_last_update_utc).toISOString()
            : nowIso,
        };
      }
    }
  } catch {
    // Fall through to static cross-rates
  }

  // 3. Fallback cross-rate via USD
  const fallbackRate = FALLBACK_USD_RATES[to] / FALLBACK_USD_RATES[from];
  return {
    from,
    to,
    rate: Number(fallbackRate.toFixed(6)),
    source: "fallback",
    updatedAt: nowIso,
  };
}
