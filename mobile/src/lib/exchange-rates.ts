import { API_BASE_URL } from "./supabase";
import type { CurrencyCode } from "@/types";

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

export async function fetchExchangeRate(
  from: CurrencyCode,
  to: CurrencyCode
): Promise<ExchangeRateResult> {
  const nowIso = new Date().toISOString();
  if (from === to) {
    return { from, to, rate: 1, source: "live", updatedAt: nowIso };
  }

  // 1. SpendFlow backend endpoint (cached ECB live rates)
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/rates?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    );
    if (res.ok) {
      const json = (await res.json()) as Partial<ExchangeRateResult>;
      if (
        typeof json.rate === "number" &&
        Number.isFinite(json.rate) &&
        json.rate > 0
      ) {
        return {
          from,
          to,
          rate: json.rate,
          source: json.source === "fallback" ? "fallback" : "live",
          updatedAt: json.updatedAt ?? nowIso,
        };
      }
    }
  } catch {
    // Fall through to direct ECB endpoint
  }

  // 2. Direct Frankfurter ECB API
  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}`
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
    // Fall through to static cross-rates
  }

  const fallbackRate = FALLBACK_USD_RATES[to] / FALLBACK_USD_RATES[from];
  return {
    from,
    to,
    rate: Number(fallbackRate.toFixed(6)),
    source: "fallback",
    updatedAt: nowIso,
  };
}
