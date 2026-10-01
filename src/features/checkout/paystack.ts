"use client";

import { useEffect, useRef } from "react";

/** Paystack inline popup + payment polling, shared by checkout and "add payment method". */

/* ───────── Paystack inline popup ───────── */

export interface PaystackPopInstance {
  resumeTransaction(accessCode: string, callbacks: { onSuccess?: (t: unknown) => void; onCancel?: () => void; onError?: (e: unknown) => void }): void;
}
declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopInstance;
  }
}
let paystackScript: Promise<void> | null = null;
export function loadPaystack(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve();
  paystackScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v2/inline.js";
    s.async = true;
    s.onload = () => (window.PaystackPop ? resolve() : reject(new Error("paystack")));
    s.onerror = () => {
      paystackScript = null;
      reject(new Error("paystack"));
    };
    document.head.append(s);
  });
  return paystackScript;
}

/* ───────── Payment polling (S4: GET shop/payments/{ref}/) ───────── */

/**
 * Polls a payment (S4) - or, with `base`, a payment-method verification (A8:
 * shop/payment-methods/verifications/) - until it succeeds or fails.
 */
export function usePaymentPoll(reference: string | null | undefined, active: boolean, onPaid: () => void, onFailed: (reason: string | null) => void, base = "/api/v1/shop/payments/") {
  const paid = useRef(onPaid);
  const failed = useRef(onFailed);
  paid.current = onPaid;
  failed.current = onFailed;
  useEffect(() => {
    if (!active || !reference) return;
    let stop = false;
    const poll = async () => {
      try {
        const r = await fetch(`${base}${encodeURIComponent(reference)}/`, { headers: { Accept: "application/json" }, cache: "no-store" });
        if (!r.ok || stop) return;
        const d = (await r.json()) as { status?: string; display_text?: string; failure_reason?: string; gateway_response?: string };
        if (d.status === "success" || d.status === "succeeded" || d.status === "verified") paid.current();
        else if (d.status === "failed" || d.status === "abandoned" || d.status === "expired") failed.current(d.display_text ?? d.failure_reason ?? d.gateway_response ?? null);
      } catch {
        // offline blip - keep polling
      }
    };
    const id = window.setInterval(() => void poll(), 3000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [reference, active, base]);
}

