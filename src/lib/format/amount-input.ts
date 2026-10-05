/**
 * Amounts as people type them: "24,999", "¥ 24,999.00", "24 999", "15%". Amount
 * inputs clean as you type (see cleanAmountOnChange - the shared <Input> does it
 * for every inputMode="decimal" field); the API also accepts these (see
 * apps/common/drf_fields.py). A comma is always a thousands separator here.
 */
const NOISE = /GH₵|GHS|CNY|RMB|[¥￥₵$%,\s\u00a0\u202f'’]/gi;

/** "¥ 24,999.00" -> "24999.00" (empty stays empty). */
export function cleanAmount(text: string | null | undefined): string {
  return (text ?? "").replace(NOISE, "");
}

/** A plain amount: digits with up to two decimals ("24999", "24999.5", "24999.50"). */
export function isAmount(text: string): boolean {
  return /^\d+(\.\d{1,2})?$/.test(text);
}

/**
 * Wrap an input's onChange so its text is cleaned first ("24,999" -> "24999").
 * Only touches the text when something is removed, and keeps the cursor where
 * it was (programmatic edits otherwise throw it to the end of the box).
 */
export function cleanAmountOnChange<E extends { target: EventTarget & { value: string } }>(handler?: (e: E) => unknown) {
  return (e: E) => {
    const el = e.target as unknown as HTMLInputElement;
    const raw = el.value;
    const cleaned = cleanAmount(raw);
    if (cleaned !== raw) {
      const caret = cleanAmount(raw.slice(0, el.selectionStart ?? raw.length)).length;
      el.value = cleaned;
      try {
        el.setSelectionRange(caret, caret);
      } catch {
        /* some input types don't support selection */
      }
    }
    return handler?.(e);
  };
}

/** react-hook-form: `{...amountField(register("price"))}` - the registered field, cleaned as you type. */
export function amountField<R extends { onChange: (event: { target: unknown; type?: unknown }) => Promise<void | boolean> }>(reg: R): R {
  const clean = cleanAmountOnChange(reg.onChange as (e: { target: EventTarget & { value: string } }) => Promise<void | boolean>);
  return { ...reg, onChange: clean as unknown as R["onChange"] };
}
