"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FileSpreadsheet, UploadCloud } from "lucide-react";
import {
  bulkImportTransactions,
  type CsvImportRowInput,
} from "@/actions/transactions";
import type { Account } from "@/lib/types";
import { Button, Label, Modal, Select } from "@/components/ui/primitives";

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvText(text: string): CsvImportRowInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes("date"));
  const typeIdx = headers.findIndex((h) => h.includes("type"));
  const amountIdx = headers.findIndex((h) => h.includes("amount"));
  const descIdx = headers.findIndex(
    (h) => h.includes("desc") || h.includes("note") || h.includes("merchant")
  );
  const catIdx = headers.findIndex((h) => h.includes("cat"));

  if (dateIdx === -1 || amountIdx === -1) return [];

  const rows: CsvImportRowInput[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const rawDate = cols[dateIdx] ?? "";
    const rawAmount = Number((cols[amountIdx] ?? "").replace(/[^0-9.-]/g, ""));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || !Number.isFinite(rawAmount) || rawAmount === 0) {
      continue;
    }

    let type: "income" | "expense" = rawAmount < 0 ? "expense" : "expense";
    if (typeIdx !== -1) {
      const t = (cols[typeIdx] ?? "").toLowerCase();
      if (t === "income" || t === "credit" || t === "cr") type = "income";
      else if (t === "expense" || t === "debit" || t === "dr") type = "expense";
    } else if (rawAmount > 0 && headers[amountIdx].includes("credit")) {
      type = "income";
    }

    rows.push({
      transaction_date: rawDate,
      type,
      amount: Math.abs(rawAmount),
      description: descIdx !== -1 ? cols[descIdx] : undefined,
      category_name: catIdx !== -1 ? cols[catIdx] : undefined,
    });
  }

  return rows;
}

export function CsvImportModal({
  open,
  onClose,
  accounts,
}: {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
}) {
  const [isPending, startTransition] = useTransition();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [fileName, setFileName] = useState("");
  const [parsedRows, setParsedRows] = useState<CsvImportRowInput[]>([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    const rows = parseCsvText(text);
    setParsedRows(rows);
    if (rows.length === 0) {
      toast.error(
        "No valid rows found. Ensure headers include Date (YYYY-MM-DD) and Amount."
      );
    }
  };

  const handleImport = () => {
    if (!accountId) {
      toast.error("Please select an account.");
      return;
    }
    if (parsedRows.length === 0) {
      toast.error("Upload a valid CSV file first.");
      return;
    }
    startTransition(async () => {
      const result = await bulkImportTransactions(accountId, parsedRows);
      if (!result.success) {
        toast.error(result.error ?? "Import failed.");
        return;
      }
      const imported = result.data?.importedCount ?? 0;
      const skipped = result.data?.skippedCount ?? 0;
      toast.success(
        `Imported ${imported} transactions${skipped > 0 ? ` (${skipped} skipped)` : ""}.`
      );
      setFileName("");
      setParsedRows([]);
      onClose();
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import transactions from CSV"
      description="Upload a CSV file (compatible with SpendFlow exports). Required columns: Date (YYYY-MM-DD), Amount. Optional: Type, Category, Description."
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="import-account">Target account</Label>
          <Select
            id="import-account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </Select>
        </div>

        <label
          htmlFor="csv-upload"
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-950/60"
        >
          <UploadCloud className="mb-2 h-6 w-6 text-slate-400" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {fileName || "Click to choose a .csv file"}
          </span>
          <span className="mt-1 text-xs text-slate-500">
            Example header: Date,Type,Category,Amount,Description
          </span>
          <input
            id="csv-upload"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={handleFileChange}
          />
        </label>

        {parsedRows.length > 0 && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <div className="flex items-center gap-2 font-semibold">
              <FileSpreadsheet className="h-4 w-4" />
              Ready to import {parsedRows.length} rows
            </div>
            <p className="mt-1 text-[11px] opacity-80">
              Categories matching your existing names are linked automatically.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={isPending}
            disabled={parsedRows.length === 0 || accounts.length === 0}
            onClick={handleImport}
          >
            Import {parsedRows.length > 0 ? `(${parsedRows.length})` : ""}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
