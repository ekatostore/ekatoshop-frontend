import { cva, type VariantProps } from "class-variance-authority";

/**
 * Variant maps for the three token-driven primitives the Auth phase needs.
 * Kept separate from the components so Server Components can import the
 * class recipes without pulling in any client code.
 */

/* ───────── Button ─────────
 * Mobile: 48px / radius 10px   ·   Desktop (lg ≥ 1024px): 34px / radius 8px / 600 / 12px
 * `size="responsive"` switches automatically; pin with `mobile` | `desktop`
 * (e.g. the Ops console is always desktop-sized from md up).
 */
export const buttonVariants = cva(
  [
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap",
    "font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150",
    /* Keyboard focus: a clear ring, offset from whatever surface the button sits on. */
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
    "active:translate-y-px",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-busy:cursor-progress",
  ],
  {
    variants: {
      intent: {
        /* Ink fill; flips with the theme (navy on light, near-white on dark) with surface-coloured text. */
        primary: "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
        /* Tinted neutral fill - second action beside a primary. */
        secondary: "bg-background-modal text-ink hover:bg-border active:bg-border/80",
        /* Bordered, transparent - sits on any surface. */
        outline: "border border-border bg-transparent text-ink hover:bg-background-modal active:bg-border",
        /* The app's bordered neutral button (kept as-is: used across most screens). */
        ghost: "border border-border bg-surface text-ink hover:bg-background-modal active:bg-border",
        /* Publish / go-live confirmations (green in the designs). success-solid keeps white text ≥ 4.5:1. */
        success: "bg-success-solid text-on-solid hover:bg-success-solid/90 active:bg-success-solid/80",
        danger: "border border-danger-border bg-surface text-danger hover:bg-callout-error active:bg-callout-error",
        /* Irreversible money-out confirmations (pay out refunds, confirm refunds) - filled red */
        critical: "bg-signal-bad text-on-solid hover:bg-signal-bad/90 active:bg-signal-bad/80",
        link: "h-auto px-0 text-accent underline-offset-2 hover:underline active:translate-y-0",
      },
      size: {
        responsive: [
          "h-btn-mobile rounded-btn px-4 text-title",
          "lg:h-btn-desktop lg:rounded-btn-desktop lg:px-3 lg:text-btn-desktop",
        ],
        mobile: "h-btn-mobile rounded-btn px-4 text-title",
        desktop: "h-btn-desktop rounded-btn-desktop px-3 text-btn-desktop",
      },
      block: {
        true: "w-full",
        false: "",
      },
    },
    compoundVariants: [{ intent: "link", className: "h-auto px-0" }],
    defaultVariants: { intent: "primary", size: "responsive", block: false },
  },
);
export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

/* ───────── Status pill ───────── */
export const pillVariants = cva(
  "inline-flex items-center gap-1 rounded-chip px-2 py-0.5 font-medium text-caption",
  {
    variants: {
      tone: {
        good: "bg-pill-good text-pill-good-fg",
        warn: "bg-pill-warn text-pill-warn-fg",
        bad: "bg-pill-bad text-pill-bad-fg",
        neutral: "bg-pill-neutral text-pill-neutral-fg",
        info: "bg-pill-info text-pill-info-fg",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);
export type PillVariantProps = VariantProps<typeof pillVariants>;

/* ───────── Callout note ───────── */
export const calloutVariants = cva("rounded-box border px-3 py-2.5 text-body", {
  variants: {
    tone: {
      info: "border-callout-info-border bg-callout-info text-callout-info-fg",
      warn: "border-callout-warn-border bg-callout-warn text-callout-warn-fg",
      error: "border-callout-error-border bg-callout-error text-callout-error-fg",
      success: "border-callout-success-border bg-callout-success text-callout-success-fg",
    },
  },
  defaultVariants: { tone: "info" },
});
export type CalloutVariantProps = VariantProps<typeof calloutVariants>;

/* ───────── Text input ─────────
 * 16px text on mobile is deliberate: iOS Safari zooms on focus below 16px.
 */
export const inputVariants = cva(
  [
    "w-full border bg-surface text-ink placeholder:text-muted",
    "h-input-mobile rounded-input px-3 text-input-mobile",
    "lg:h-input-desktop lg:rounded-input-sm lg:text-body-lg",
    "transition-[border-color,box-shadow] hover:border-muted",
    "focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25",
    "disabled:bg-background-modal disabled:text-muted disabled:hover:border-border",
  ],
  {
    variants: {
      invalid: {
        true: "border-callout-error-border hover:border-callout-error-border focus-visible:border-danger focus-visible:ring-danger/25",
        false: "border-border",
      },
    },
    defaultVariants: { invalid: false },
  },
);
export type InputVariantProps = VariantProps<typeof inputVariants>;
