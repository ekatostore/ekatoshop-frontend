import "server-only";

import { endOfDay, isAfter, parseISO, startOfDay } from "date-fns";

import { rawServerJson } from "@/lib/api/raw-server";
import { toPesewas } from "@/lib/format/money";

import { get, snapshot } from "./dashboard";
import { listJournal } from "./queries";
import type { JournalEntry } from "./types";

/** Cash accounts that make up "the holding account" float: Paystack balance + holding bank. */
export const CASH_CODES = ["1000", "1010"] as const;

export type MovementKind = "payment" | "supplier" | "refund" | "release" | "other";

export interface CashMovement {
  id: string;
  postedAt: string;
  kind: MovementKind;
  typeLabel: string;
  counterparty: string;
  reference: string | null;
  /** Signed pesewas: + into the account, − out. */
  amount: number;
  /** Account balance after this movement, pesewas. */
  balance: number;
  status: string;
  statusTone: "good" | "warn" | "bad" | "info" | "neutral";
}

export interface CashDay {
  date: string;
  rows: CashMovement[];
  totals: { in: number; outSupplier: number; outRefunds: number; closing: number };
  /** False when the day had more entries than we page through (500). */
  complete: boolean;
}

/** Proposed GET ledger/cash-movements/?date= row. */
interface ApiMovement {
  id: string;
  posted_at: string;
  kind: MovementKind;
  counterparty: string;
  reference: string | null;
  amount: string;
  balance_after: string;
  status: string;
  status_tone?: CashMovement["statusTone"];
}

const TYPE: Record<string, { kind: MovementKind; label: string; status: string; tone: CashMovement["statusTone"] }> = {
  payment: { kind: "payment", label: "Payment in", status: "Received", tone: "good" },
  supplier_payment: { kind: "supplier", label: "Supplier", status: "Recorded", tone: "warn" },
  refund: { kind: "refund", label: "Refund out", status: "Sent", tone: "info" },
  release: { kind: "release", label: "Release", status: "Completed", tone: "good" },
  settlement: { kind: "other", label: "Settlement", status: "Posted", tone: "neutral" },
  wallet: { kind: "other", label: "Wallet", status: "Posted", tone: "neutral" },
  adjustment: { kind: "other", label: "Adjustment", status: "Posted", tone: "neutral" },
  reconciliation: { kind: "other", label: "Reconciliation", status: "Posted", tone: "neutral" },
  reversal: { kind: "other", label: "Reversal", status: "Reversed", tone: "bad" },
};

const REF = /\b(?:KG|PO|RF|REL|BL|AWB)-\d+\b|\beks_[0-9a-f]{6,}\b|\bMM-[0-9A-Z-]+\b/i;

export const KIND_LABEL: Record<MovementKind, string> = {
  payment: "Payment in",
  supplier: "Supplier",
  refund: "Refund out",
  release: "Release",
  other: "Other",
};

function fromEntry(entry: JournalEntry): Omit<CashMovement, "balance"> | null {
  const cash = entry.lines.filter((l) => l.account_code && (CASH_CODES as readonly string[]).includes(l.account_code));
  const amount = cash.reduce((n, l) => n + toPesewas(l.debit_amount) - toPesewas(l.credit_amount), 0);
  if (amount === 0) return null;
  const meta = TYPE[entry.source_type] ?? { kind: "other" as const, label: entry.source_type.replace(/_/g, " "), status: "Posted", tone: "neutral" as const };
  const description = entry.description ?? "";
  return {
    id: entry.id,
    postedAt: entry.posted_at ?? cash[0]?.posted_at ?? "",
    kind: meta.kind,
    typeLabel: meta.label,
    counterparty: description || `Entry #${entry.entry_no}`,
    reference: REF.exec(description)?.[0] ?? null,
    amount,
    status: meta.status,
    statusTone: meta.tone,
  };
}

/**
 * Every movement in and out of the cash float on one day (wireframe 25).
 * Proposed endpoint first; otherwise built from that day's journal entries
 * (up to 20 pages) with the running balance walked back from the
 * end-of-day balance snapshot.
 */
export async function getCashDay(date: string, now: Date = new Date()): Promise<CashDay> {
  const day = parseISO(date);
  const from = startOfDay(day);
  const to = isAfter(endOfDay(day), now) ? now : endOfDay(day);

  const direct = await rawServerJson<{ rows: ApiMovement[]; closing_balance: string }>("staff", "/api/v1/ledger/cash-movements/", {
    query: { date },
  }).catch(() => null);

  let movements: Omit<CashMovement, "balance">[];
  let closing: number;
  let complete = true;

  if (direct?.rows) {
    movements = direct.rows.map((r) => ({
      id: r.id,
      postedAt: r.posted_at,
      kind: r.kind,
      typeLabel: KIND_LABEL[r.kind] ?? r.kind,
      counterparty: r.counterparty,
      reference: r.reference,
      amount: toPesewas(r.amount),
      status: r.status,
      statusTone: r.status_tone ?? "neutral",
    }));
    closing = toPesewas(direct.closing_balance);
  } else {
    const entries: JournalEntry[] = [];
    for (let page = 1; page <= 20; page += 1) {
      const data = await listJournal({ page, posted_from: from.toISOString(), posted_to: to.toISOString() });
      entries.push(...data.results);
      if (!data.next) break;
      if (page === 20) complete = false;
    }
    movements = entries.map(fromEntry).filter((m): m is Omit<CashMovement, "balance"> => m !== null);
    const snap = await snapshot(to);
    closing = CASH_CODES.reduce((n, code) => n + get(snap, code).balance, 0);
  }

  // Newest first, each row showing the balance right after it.
  movements.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  let running = closing;
  const rows: CashMovement[] = movements.map((m) => {
    const row = { ...m, balance: running };
    running -= m.amount;
    return row;
  });

  return {
    date,
    rows,
    complete,
    totals: {
      in: rows.filter((r) => r.amount > 0).reduce((n, r) => n + r.amount, 0),
      outSupplier: rows.filter((r) => r.kind === "supplier" && r.amount < 0).reduce((n, r) => n + r.amount, 0),
      outRefunds: rows.filter((r) => r.kind === "refund" && r.amount < 0).reduce((n, r) => n + r.amount, 0),
      closing,
    },
  };
}
