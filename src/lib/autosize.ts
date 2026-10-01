/**
 * Grow a textarea with its text, up to `max` pixels, then scroll.
 *
 * scrollHeight counts text + padding but not the border, so with border-box
 * sizing a height of scrollHeight is 2px too short - and the browser shows a
 * scrollbar on the very first line. The border is added back (measured, not
 * assumed), and the scrollbar only appears once the box has reached `max`.
 */
export function autosize(el: HTMLTextAreaElement | null, max: number): void {
  if (!el) return;
  el.style.height = "auto";
  const border = el.offsetHeight - el.clientHeight;
  const full = el.scrollHeight + border;
  el.style.height = `${Math.min(full, max)}px`;
  el.style.overflowY = full > max ? "auto" : "hidden";
}
