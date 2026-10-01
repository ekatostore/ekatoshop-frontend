"use client";

/**
 * Keeps what the buyer typed on Create account while they verify, so
 * "Change number" on the code screen doesn't wipe their name and email.
 * sessionStorage only (gone when the tab closes); the password is never stored.
 */

export interface SignupDraft {
  full_name: string;
  phone: string;
  email: string;
  whatsapp: boolean;
}

const KEY = "eka:signup-draft";

export function loadSignupDraft(): Partial<SignupDraft> | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Partial<SignupDraft>) : null;
  } catch {
    return null;
  }
}

export function saveSignupDraft(draft: SignupDraft): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // private mode / storage full - losing the draft is fine
  }
}

export function clearSignupDraft(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
