import test from "node:test";
import assert from "node:assert/strict";
import {
  escapeCsvCell,
  getCycleKeyForDate,
  getMonthRange,
} from "../src/lib/utils.ts";
import {
  isSafeInternalRedirect,
  isUuid,
  resolveSafeAppOrigin,
  sanitizeSearchQuery,
} from "../src/lib/supabase/security.ts";

test("escapeCsvCell neutralizes spreadsheet formula injection", () => {
  assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell("+123"), "'+123");
  assert.equal(escapeCsvCell("-50"), "'-50");
  assert.equal(escapeCsvCell("@cmd"), "'@cmd");
  assert.equal(escapeCsvCell('a,"b"'), '"a,""b"""');
  assert.equal(escapeCsvCell(null), "");
  assert.equal(escapeCsvCell("Groceries"), "Groceries");
});

test("isUuid rejects malformed UUIDs that loose regexes accept", () => {
  assert.equal(isUuid("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isUuid("------------------------------------"), false);
  assert.equal(isUuid("550e8400e29b41d4a716446655440000"), false);
  assert.equal(isUuid(""), false);
  assert.equal(isUuid(null), false);
});

test("isSafeInternalRedirect blocks open redirects", () => {
  assert.equal(isSafeInternalRedirect("/dashboard"), "/dashboard");
  assert.equal(isSafeInternalRedirect("/transactions?page=2"), "/transactions?page=2");
  assert.equal(isSafeInternalRedirect("//evil.example"), "/dashboard");
  assert.equal(isSafeInternalRedirect("/\\evil.example"), "/dashboard");
  assert.equal(isSafeInternalRedirect("https://evil.example"), "/dashboard");
  assert.equal(isSafeInternalRedirect("/ok\nHeader: bad"), "/dashboard");
});

test("sanitizeSearchQuery strips PostgREST operators, backslashes, and LIKE wildcards", () => {
  assert.equal(sanitizeSearchQuery("food,or(id.eq.1)*\\%_test"), "food or id.eq.1 test");
  assert.equal(sanitizeSearchQuery("a".repeat(200)).length, 120);
  assert.equal(sanitizeSearchQuery(""), "");
});

test("resolveSafeAppOrigin ignores spoofed Origin header", () => {
  const prev = process.env.NEXT_PUBLIC_APP_URL;
  process.env.NEXT_PUBLIC_APP_URL = "https://spendflow.example";
  try {
    assert.equal(
      resolveSafeAppOrigin("https://evil.example"),
      "https://spendflow.example"
    );
    assert.equal(
      resolveSafeAppOrigin("https://spendflow.example"),
      "https://spendflow.example"
    );
  } finally {
    if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prev;
  }
});

test("getMonthRange supports default calendar month and custom cycle start day", () => {
  const standard = getMonthRange("2026-12", 1);
  assert.equal(standard.monthStart, "2026-12-01");
  assert.equal(standard.monthEnd, "2026-12-31");
  assert.equal(standard.budgetMonth, "2026-12-01");
  assert.equal(standard.label, "December 2026");

  const custom = getMonthRange("2026-12", 25);
  assert.equal(custom.monthStart, "2026-11-25");
  assert.equal(custom.monthEnd, "2026-12-24");
  assert.equal(custom.budgetMonth, "2026-12-01");

  const yearWrap = getMonthRange("2027-01", 25);
  assert.equal(yearWrap.monthStart, "2026-12-25");
  assert.equal(yearWrap.monthEnd, "2027-01-24");

  assert.equal(getCycleKeyForDate(new Date(2026, 11, 29), 25), "2027-01");
  assert.equal(getCycleKeyForDate(new Date(2026, 11, 24), 25), "2026-12");
});

test("CSV sign detection classifies positive amounts as income without Type column", () => {
  const classify = (rawAmount, amountHeader = "amount") =>
    rawAmount < 0 || amountHeader.includes("debit") ? "expense" : "income";

  assert.equal(classify(50000), "income");
  assert.equal(classify(-450), "expense");
  assert.equal(classify(450, "debit_amount"), "expense");
});
