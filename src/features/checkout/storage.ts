"use client";

/**
 * Remembers which order the buyer is paying for, so the Paystack return page
 * knows what to confirm. Paystack's callback carries only its own reference,
 * and there's no "order by reference" endpoint, so we stash the order id
 * ourselves before redirecting.
 */

const LAST_ORDER = "eka_last_order";

export interface RememberedOrder {
  id: string;
  code: string;
  reference: string | null;
  /** Enough to clear the idempotency key once the order is confirmed. */
  campaignId: string;
  tierId: string;
  quantity: number;
}

export function rememberOrder(order: RememberedOrder): void {
  try {
    sessionStorage.setItem(LAST_ORDER, JSON.stringify(order));
  } catch {
    // ignore
  }
}

export function readLastOrder(): RememberedOrder | null {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER);
    return raw ? (JSON.parse(raw) as RememberedOrder) : null;
  } catch {
    return null;
  }
}

export function clearLastOrder(): void {
  try {
    sessionStorage.removeItem(LAST_ORDER);
  } catch {
    // ignore
  }
}
