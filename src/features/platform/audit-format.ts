import { targetHref } from "@/features/ops/targets";

import type { AuditLog, AuditTone } from "./types";

/**
 * How an audit row reads on screen. The backend is asked (gap A3) to send
 * `summary` and `tone`; until it does, the code is humanised and the tone is
 * inferred from a few unambiguous keywords. Pure - shared by the table, the
 * phone rows and the tests.
 */

/** Tokens that should keep their capitals when an action code is humanised. */
const ACRONYMS: Record<string, string> = {
  po: "PO",
  pos: "POs",
  moq: "MOQ",
  sms: "SMS",
  fx: "FX",
  vat: "VAT",
  sla: "SLA",
  "2fa": "2FA",
  otp: "OTP",
  pii: "PII",
  csv: "CSV",
  momo: "MoMo",
  id: "ID",
};

/** `refund.process_failed` → "Refund process failed"; `staff_order` → "Staff order". */
export function humanizeAction(code: string): string {
  const words = code
    .trim()
    .split(/[._\-:/\s]+/)
    .filter(Boolean)
    .map((w) => ACRONYMS[w.toLowerCase()] ?? w.toLowerCase());
  if (words.length === 0) return "Unknown action";
  const [head = "", ...rest] = words;
  const first = ACRONYMS[head.toLowerCase()] ? head : head.charAt(0).toUpperCase() + head.slice(1);
  return [first, ...rest].join(" ");
}

const BAD = /(fail|reject|revers|declin|denied|error)/i;
const GOOD = /(release)/i;

/**
 * Colour for the Action cell. Deliberately narrow: red for failures, green
 * only for money released - the two cases the design highlights. Cancels,
 * suspensions and edits stay neutral so colour keeps meaning something.
 */
export function auditTone(row: Pick<AuditLog, "action" | "tone">): AuditTone {
  if (row.tone === "good" || row.tone === "bad" || row.tone === "neutral") return row.tone;
  if (BAD.test(row.action)) return "bad";
  if (GOOD.test(row.action)) return "good";
  return "neutral";
}

export function auditSummary(row: Pick<AuditLog, "action" | "summary">): string {
  const summary = row.summary?.trim();
  return summary ? summary : humanizeAction(row.action);
}

export interface AuditActorLabel {
  label: string;
  isSystem: boolean;
}

/** "Kwesi Otoo", "System", or "Staff member" when a name is missing for a real actor. */
export function auditActor(row: Pick<AuditLog, "actor" | "actor_name">): AuditActorLabel {
  const name = row.actor_name?.trim();
  if (name) return { label: name, isSystem: false };
  if (!row.actor) return { label: "System", isSystem: true };
  return { label: "Staff member", isSystem: false };
}

/** The Target cell: the human ref if present, else the type, else nothing. */
export function auditTargetLabel(row: Pick<AuditLog, "target_ref" | "target_type">): string | null {
  const ref = row.target_ref?.trim();
  if (ref) return ref;
  const type = row.target_type?.trim();
  return type ? humanizeAction(type) : null;
}

export function auditTargetHref(row: Pick<AuditLog, "target_type" | "target_id" | "target_ref">): string | null {
  return targetHref(row.target_type, row.target_id ?? null, row.target_ref ?? null);
}

export const SYSTEM_ACTOR = "system";
