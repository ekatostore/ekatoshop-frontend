"use client";

import { useEffect, useRef } from "react";

/**
 * One-tap code fill on Android Chrome (WebOTP). Works once the SMS ends with
 * `@<site host> #<code>` (API gap C15); until then the request simply never
 * resolves. iOS fills from `autocomplete="one-time-code"` without this.
 * Aborted on unmount or when `active` goes false.
 */
export function useWebOtp(active: boolean, onCode: (code: string) => void) {
  const handler = useRef(onCode);
  handler.current = onCode;

  useEffect(() => {
    if (!active || typeof window === "undefined" || !("OTPCredential" in window)) return;
    const controller = new AbortController();
    navigator.credentials
      .get({ otp: { transport: ["sms"] }, signal: controller.signal } as CredentialRequestOptions)
      .then((credential) => {
        const code = (credential as { code?: string } | null)?.code;
        if (code && /^\d{6}$/.test(code)) handler.current(code);
      })
      .catch(() => undefined); // aborted, denied or unsupported - typing still works
    return () => controller.abort();
  }, [active]);
}
