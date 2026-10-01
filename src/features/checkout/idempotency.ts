"use client";

/**
 * A stable Idempotency-Key per (campaign, tier, quantity) checkout intent, kept
 * in sessionStorage so a refresh or a back-and-retry replays the same order
 * (the API returns 200 with the existing order) instead of creating a second
 * one. Cleared once the order is confirmed, so a later purchase gets a fresh key.
 */

function storageKey(campaignId: string, tierId: string, quantity: number): string {
  return `eka_idem_${campaignId}_${tierId}_${quantity}`;
}

export function checkoutKey(campaignId: string, tierId: string, quantity: number): string {
  const key = storageKey(campaignId, tierId, quantity);
  try {
    const existing = sessionStorage.getItem(key);
    if (existing) return existing;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(key, fresh);
    return fresh;
  } catch {
    return crypto.randomUUID();
  }
}

export function clearCheckoutKey(campaignId: string, tierId: string, quantity: number): void {
  try {
    sessionStorage.removeItem(storageKey(campaignId, tierId, quantity));
  } catch {
    // sessionStorage unavailable - nothing to clear
  }
}
