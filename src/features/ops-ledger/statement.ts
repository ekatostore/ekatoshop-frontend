import type { StatementLine } from "./types";

/**
 * Parse a provider statement export (CSV) into reconciliation lines.
 *
 * Accepts what MoMo/Telecel/Paystack exports tend to look like: a header row
 * naming the columns in any order (reference / transaction id, amount, phone
 * / msisdn), quoted fields, thousands separators and a currency prefix.
 * Without a recognisable header it assumes `reference,amount[,phone]`.
 * Amounts are taken as absolute values - the backend matches on magnitude.
 */

export interface ParsedStatement {
  lines: StatementLine[];
  /** 1-based source row numbers that were skipped, with why. */
  skipped: { row: number; reason: string }[];
}

function splitCsvRow(row: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < row.length; i += 1) {
    const ch = row[i];
    if (quoted) {
      if (ch === '"' && row[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === ";" || ch === "\t") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const REF_HEAD = /^(ref|reference|transaction[ _-]?id|txn[ _-]?id|external[ _-]?id|financial[ _-]?transaction[ _-]?id|id)$/i;
const AMOUNT_HEAD = /^(amount|amt|value|credit|debit|amount[ _-]?\(?ghs\)?)$/i;
const PHONE_HEAD = /^(phone|msisdn|mobile|number|from|to|counterparty|account)$/i;

/** "GHS 8,580.00" / "₵8,580" / "-1,692.50" → "8580.00"; null when not a number. */
export function normaliseAmount(raw: string): string | null {
  const cleaned = raw.replace(/[^\d.,-]/g, "").replace(/,/g, "");
  if (!cleaned || !/\d/.test(cleaned)) return null;
  const n = Math.abs(Number(cleaned));
  return Number.isFinite(n) ? n.toFixed(2) : null;
}

export function parseStatement(text: string): ParsedStatement {
  const rows = text.replace(/^\uFEFF/, "").split(/\r?\n/).map((r) => r.trim());
  const skipped: ParsedStatement["skipped"] = [];
  const lines: StatementLine[] = [];

  let refCol = 0;
  let amountCol = 1;
  let phoneCol: number | null = 2;
  let start = 0;

  const firstRow = rows.find((r) => r.length > 0);
  if (firstRow) {
    const cells = splitCsvRow(firstRow);
    const ref = cells.findIndex((c) => REF_HEAD.test(c));
    const amount = cells.findIndex((c) => AMOUNT_HEAD.test(c));
    if (ref >= 0 && amount >= 0) {
      refCol = ref;
      amountCol = amount;
      const phone = cells.findIndex((c) => PHONE_HEAD.test(c));
      phoneCol = phone >= 0 ? phone : null;
      start = rows.indexOf(firstRow) + 1;
    }
  }

  for (let i = start; i < rows.length; i += 1) {
    const row = rows[i] ?? "";
    if (!row) continue;
    const cells = splitCsvRow(row);
    const reference = cells[refCol] ?? "";
    const amount = normaliseAmount(cells[amountCol] ?? "");
    if (!reference) {
      skipped.push({ row: i + 1, reason: "no reference" });
      continue;
    }
    if (amount === null) {
      skipped.push({ row: i + 1, reason: "no amount" });
      continue;
    }
    const phone = phoneCol !== null ? (cells[phoneCol] ?? "").trim() : "";
    lines.push({ reference, amount, ...(phone ? { phone } : {}) });
  }
  return { lines, skipped };
}
