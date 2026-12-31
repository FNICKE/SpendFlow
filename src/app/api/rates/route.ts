import { NextResponse } from "next/server";
import {
  getExchangeRate,
  isSupportedCurrency,
} from "@/lib/exchange-rates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = (searchParams.get("from") ?? "").trim().toUpperCase();
  const to = (searchParams.get("to") ?? "").trim().toUpperCase();

  if (!isSupportedCurrency(from) || !isSupportedCurrency(to)) {
    return NextResponse.json(
      { error: "Unsupported currency code. Use INR, USD, EUR, GBP, JPY, CAD, or AUD." },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const result = await getExchangeRate(from, to);
  return NextResponse.json(result, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600",
    },
  });
}
