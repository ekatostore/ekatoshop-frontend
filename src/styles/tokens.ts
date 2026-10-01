/**
 * ekatostore design tokens - single source of truth.
 *
 * Consumed by:
 *   - tailwind.config.ts   (utility classes)
 *   - Recharts / canvas / inline SVG, where a class can't reach
 *
 * Rules:
 *   - Never hard-code a hex anywhere else in the codebase. Import from here
 *     or use the Tailwind utility.
 *   - `as const` keeps every value a literal type, so consumers get
 *     autocomplete and typos fail at compile time.
 */

export const palette = {
  /* Ink - primary text, primary button fill */
  ink: "#0f1c33",
  secondaryText: "#5c6b83",
  muted: "#8494ab",
  accent: "#1d4ed8",
  surface: "#ffffff",

  /* Grounds */
  bgMobile: "#f6f8fb",
  bgDesktop: "#f4f6f9",
  bgModal: "#eef1f5",

  /* Tables */
  tableHead: "#f8fafc",
  tableFooter: "#fafbfd",

  /* Borders */
  border: "#e2e7ee",
  hairline: "#eef1f5",
  cardBorder: "rgba(15, 28, 51, 0.12)",

  /* Placeholder hatch stripes */
  hatchA: "#dfe5ee",
  hatchB: "#eef1f5",
} as const;

/** Tone set shared by status pills. */
export const pill = {
  good: { bg: "#dcfce7", fg: "#166534" },
  warn: { bg: "#fef3c7", fg: "#92400e" },
  bad: { bg: "#fee2e2", fg: "#991b1b" },
  neutral: { bg: "#eef2f7", fg: "#41506b" },
  /* In-flight logistics (customs, in transit) - the blue pill in the order designs */
  info: { bg: "#dbeafe", fg: "#1e40af" },
} as const;

/** Tone set shared by callout notes. */
export const callout = {
  info: { bg: "#eff6ff", border: "#bfdbfe", fg: "#1e40af" },
  warn: { bg: "#fef3c7", border: "#fde68a", fg: "#92400e" },
  error: { bg: "#fef2f2", border: "#fecaca", fg: "#991b1b" },
  success: { bg: "#f0fdf4", border: "#bbf7d0", fg: "#166534" },
} as const;

export const danger = {
  border: "#fecaca",
  fg: "#991b1b",
} as const;

export const toggle = {
  on: "#16a34a",
  off: "#cbd5e1",
  knob: "#ffffff",
} as const;

/**
 * Console sidebar (dark navy rail). Same in both themes - the rail is the
 * brand anchor - so these are literal values, surfaced as CSS vars in
 * globals.css for the few places a class can't reach.
 */
export const nav = {
  bg: "#0f1c33",
  fg: "#c5cfdd",
  muted: "#6f809b",
  hover: "rgba(255, 255, 255, 0.06)",
  active: "rgba(255, 255, 255, 0.10)",
  activeFg: "#ffffff",
} as const;

/**
 * Signal colours for numbers, bars and badges on the ops dashboards
 * (the design's green "near MOQ", amber "closing soon", red "liability").
 */
export const signal = {
  good: "#16a34a",
  warn: "#d97706",
  bad: "#dc2626",
  urgent: "#92400e",
  info: "#1e40af",
  chartPast: "#cbd5e1",
  chartRecent: "#94a3b8",
  chartNow: "#1d4ed8",
} as const;

export const progress = {
  track: "#eef2f7",
  fill: "#1d4ed8",
  complete: "#166534",
} as const;

/**
 * Three steps, so neighbours line up: every control (input, select, button) is
 * 8px at every breakpoint; boxes inside surfaces (menus, dropdown panels,
 * insets) 10px; surfaces (cards, modals) 12px. The older names stay as aliases.
 */
export const radius = {
  /* Controls */
  control: "8px",
  "input-sm": "8px",
  input: "8px",
  "btn-desktop": "8px",
  btn: "8px",
  /* Boxes inside surfaces */
  box: "10px",
  /* Surfaces */
  "card-sm": "12px",
  card: "12px",
  modal: "12px",
  /* Chips */
  chip: "99px",
} as const;

export const shadow = {
  modal: "0 12px 34px rgba(15, 28, 51, 0.14)",
} as const;

/** Control heights, measured from the wireframes. */
export const size = {
  "btn-mobile": "48px",
  "btn-desktop": "34px",
  "input-mobile": "48px",
  "input-desktop": "36px",
  "otp-cell": "48px",
} as const;

/**
 * Type scale extracted from the wireframes (they run dense: 10.5–20px).
 * Tuple = [font-size, { lineHeight, letterSpacing?, fontWeight? }].
 */
/**
 * UI type scale. Each size is a CSS variable (globals.css): a phone value in
 * :root and the original desktop value from 1024px (lg) - so phones read at
 * 14px body / 12px captions while desktop stays exactly as designed.
 *
 *   token        phone        desktop
 *   micro        11 / 14      10.5 / 14
 *   caption      12 / 16      11 / 15
 *   label        13 / 18      11.5 / 16
 *   btn-desktop  13 / 18      12 / 16
 *   body-sm      13 / 18      12 / 17
 *   body         14 / 20      12.5 / 18
 *   body-lg      15 / 22      13 / 19
 *   title        16 / 22      14 / 20
 *   title-lg     17 / 24      15 / 21
 *   heading      20 / 26      18 / 24
 *   display      22 / 28      20 / 26
 *   display-lg   26 / 32      28 / 34
 */
export const fontSize = {
  micro: ["var(--fs-micro)", { lineHeight: "var(--lh-micro)", letterSpacing: "0.05em" }], // eyebrows, tiny meta
  caption: ["var(--fs-caption)", { lineHeight: "var(--lh-caption)" }],
  label: ["var(--fs-label)", { lineHeight: "var(--lh-label)" }],
  "btn-desktop": ["var(--fs-btn-desktop)", { lineHeight: "var(--lh-btn-desktop)", fontWeight: "600" }],
  "body-sm": ["var(--fs-body-sm)", { lineHeight: "var(--lh-body-sm)" }],
  body: ["var(--fs-body)", { lineHeight: "var(--lh-body)" }],
  "body-lg": ["var(--fs-body-lg)", { lineHeight: "var(--lh-body-lg)" }],
  title: ["var(--fs-title)", { lineHeight: "var(--lh-title)" }],
  "title-lg": ["var(--fs-title-lg)", { lineHeight: "var(--lh-title-lg)" }],
  /* 16px is the floor for mobile <input> - anything smaller triggers iOS zoom-on-focus */
  "input-mobile": ["16px", { lineHeight: "22px" }],
  heading: ["var(--fs-heading)", { lineHeight: "var(--lh-heading)" }],
  display: ["var(--fs-display)", { lineHeight: "var(--lh-display)" }],
  "display-lg": ["var(--fs-display-lg)", { lineHeight: "var(--lh-display-lg)", letterSpacing: "-0.01em" }],
  /* Marketing scale (homepage): fluid, semibold, tight tracking. 15–16px body. */
  "mkt-display": ["clamp(2.6rem, 1.35rem + 4.8vw, 4.75rem)", { lineHeight: "1", letterSpacing: "-0.045em", fontWeight: "600" }],
  "mkt-h2": ["clamp(1.75rem, 1.3rem + 1.7vw, 2.6rem)", { lineHeight: "1.1", letterSpacing: "-0.035em", fontWeight: "600" }],
  "mkt-h3": ["1.0625rem", { lineHeight: "1.4", letterSpacing: "-0.015em", fontWeight: "500" }],
  "mkt-lead": ["clamp(1.0625rem, 1rem + 0.3vw, 1.1875rem)", { lineHeight: "1.6" }],
  "mkt-body": ["0.9375rem", { lineHeight: "1.6" }],
  "mkt-small": ["0.8125rem", { lineHeight: "1.5" }],
  "mkt-meta": ["0.6875rem", { lineHeight: "1rem", letterSpacing: "0.02em" }],
  "mkt-price": ["1.875rem", { lineHeight: "1", letterSpacing: "-0.03em", fontWeight: "500" }],
} as const;

export type FontSizeToken = keyof typeof fontSize;
export type SignalTone = keyof typeof signal;
export type PillTone = keyof typeof pill;
export type CalloutTone = keyof typeof callout;
