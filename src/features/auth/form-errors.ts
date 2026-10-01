/** Shared by the sign-up forms (phone and Google), so both say and do the same. */
export const TERMS_REQUIRED = "Tick the box to accept the terms, refund policy and privacy policy.";

/**
 * Bring a field with an error into view and focus it. Waits one frame so React
 * has drawn the error text first (the field's aria-describedby then points at a
 * real message, which screen readers read on focus). Centred so it isn't hidden
 * under the phone keyboard or a sticky bar; instant for reduced-motion users.
 */
export function revealField(get: () => HTMLElement | null | undefined): void {
  requestAnimationFrame(() => {
    const el = get();
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    el.scrollIntoView?.({ block: "center", behavior: reduce ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  });
}
