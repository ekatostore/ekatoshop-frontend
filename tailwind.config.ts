import type { Config } from "tailwindcss";

import {
  fontSize,
  nav,
  progress,
  radius,
  shadow,
  signal,
  size,
  toggle,
} from "./src/styles/tokens";

/**
 * Tailwind v4 note: v4 is CSS-first, but it still loads a JS/TS config when
 * the stylesheet opts in with `@config "../../tailwind.config.ts";`
 * (see src/app/globals.css). Content paths are auto-detected in v4, so
 * `content` is kept only as an explicit, harmless hint.
 *
 * Everything lives under `extend` so Tailwind's defaults (spacing, grid,
 * breakpoints, etc.) remain available.
 */
const config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      /* ───────── Typography ───────── */
      fontFamily: {
        // CSS vars are injected by next/font in src/app/fonts.ts
        sans: ["var(--font-plex-sans)", "IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        ...fontSize,
      },

      /* ───────── Colour ───────── */
      colors: {
        // Core
        primary: {
          DEFAULT: "var(--c-ink)",
          foreground: "var(--c-surface)",
        },
        ink: "var(--c-ink)",
        /* Brand stage for marketing pages (see --b-* in globals.css; flips with .dark). */
        brand: {
          navy: "var(--b-navy)",
          "navy-raised": "var(--b-navy-raised)",
          "on-navy": "var(--b-on-navy)",
          "on-navy-soft": "var(--b-on-navy-soft)",
          marigold: "var(--b-marigold)",
          "marigold-hover": "var(--b-marigold-hover)",
          "on-marigold": "var(--b-on-marigold)",
          signal: "var(--b-signal)",
        },
        "secondary-text": "var(--c-secondary-text)",
        muted: "var(--c-muted)",
        accent: {
          DEFAULT: "var(--c-accent)",
          /* Text on an accent fill — white on the light theme's deep blue, navy on the dark theme's light blue. */
          foreground: "var(--c-accent-fg)",
        },
        /* Landing page palette (src/features/landing): values flip under .dark in globals.css. */
        lp: {
          bg: "var(--lp-bg)",
          surface: "var(--lp-surface)",
          raised: "var(--lp-raised)",
          border: "var(--lp-border)",
          "border-strong": "var(--lp-border-strong)",
          ink: "var(--lp-ink)",
          muted: "var(--lp-muted)",
          faint: "var(--lp-faint)",
          harbour: "var(--lp-harbour)",
          marigold: "var(--lp-marigold)",
          "marigold-fill": "var(--lp-marigold-fill)",
          go: "var(--lp-go)",
          glass: "var(--lp-glass)",
          route: "var(--lp-route)",
        },
        /* Text / icons on solid fills (navy rail, signal badges). */
        "on-solid": "var(--c-on-solid)",
        /* Green confirm fill that keeps white text at ≥ 4.5:1 in both themes. */
        "success-solid": "var(--c-success-solid)",
        surface: "var(--c-surface)",

        // Grounds  → bg-background-mobile / bg-background-desktop / bg-background-modal
        background: {
          mobile: "var(--c-bg-mobile)",
          desktop: "var(--c-bg-desktop)",
          modal: "var(--c-bg-modal)",
        },

        // Tables   → bg-table-head / bg-table-footer
        table: {
          head: "var(--c-table-head)",
          footer: "var(--c-table-footer)",
        },

        // Borders  → border-border / border-border-hairline / border-border-card
        border: {
          DEFAULT: "var(--c-border)",
          default: "var(--c-border)",
          hairline: "var(--c-hairline)",
          card: "var(--c-card-border)",
        },

        // Hatch placeholder stripes (consumed by the .bg-hatch utility)
        hatch: {
          a: "var(--c-hatch-a)",
          b: "var(--c-hatch-b)",
        },

        // Danger button → border-danger-border text-danger
        danger: {
          DEFAULT: "var(--c-danger)",
          border: "var(--c-danger-border)",
        },

        // Status pills → bg-pill-good text-pill-good-fg
        pill: {
          good: "var(--c-pill-good)",
          "good-fg": "var(--c-pill-good-fg)",
          warn: "var(--c-pill-warn)",
          "warn-fg": "var(--c-pill-warn-fg)",
          bad: "var(--c-pill-bad)",
          "bad-fg": "var(--c-pill-bad-fg)",
          neutral: "var(--c-pill-neutral)",
          "neutral-fg": "var(--c-pill-neutral-fg)",
          info: "var(--c-pill-info)",
          "info-fg": "var(--c-pill-info-fg)",
        },

        // Callouts → bg-callout-info border-callout-info-border text-callout-info-fg
        callout: {
          info: "var(--c-callout-info)",
          "info-border": "var(--c-callout-info-border)",
          "info-fg": "var(--c-callout-info-fg)",
          warn: "var(--c-callout-warn)",
          "warn-border": "var(--c-callout-warn-border)",
          "warn-fg": "var(--c-callout-warn-fg)",
          error: "var(--c-callout-error)",
          "error-border": "var(--c-callout-error-border)",
          "error-fg": "var(--c-callout-error-fg)",
          success: "var(--c-callout-success)",
          "success-border": "var(--c-callout-success-border)",
          "success-fg": "var(--c-callout-success-fg)",
        },

        // Toggle → bg-toggle-on / bg-toggle-off / bg-toggle-knob
        toggle: {
          on: toggle.on,
          off: "var(--c-toggle-off)",
          knob: toggle.knob,
        },

        // Sidebar → bg-nav text-nav-fg hover:bg-nav-hover
        nav: {
          DEFAULT: nav.bg,
          fg: nav.fg,
          muted: nav.muted,
          hover: nav.hover,
          active: nav.active,
          "active-fg": nav.activeFg,
          /* Error text on the navy rail/bubbles (same in both themes, like the rail). */
          danger: "var(--c-nav-danger)",
        },

        // Signals → text-signal-good / bg-signal-bad
        signal: {
          good: signal.good,
          warn: signal.warn,
          bad: signal.bad,
          urgent: signal.urgent,
          info: signal.info,
          "chart-past": signal.chartPast,
          "chart-recent": signal.chartRecent,
          "chart-now": signal.chartNow,
        },

        // Progress → bg-progress-track / bg-progress-fill / bg-progress-complete
        progress: {
          track: progress.track,
          fill: progress.fill,
          complete: progress.complete,
        },
      },

      /* ───────── Shape ───────── */
      borderRadius: {
        ...radius,
      },
      boxShadow: {
        modal: shadow.modal,
      },
      height: {
        ...size,
      },
      minHeight: {
        ...size,
      },

      /* ───────── Layout ───────── */
      maxWidth: {
        // Wireframe frame widths
        "mobile-frame": "390px",
        "auth-form": "400px",
        "desktop-frame": "1180px",
        "console-frame": "1440px",
      },
      width: {
        "otp-cell": size["otp-cell"],
        sidebar: "13rem",
      },
      keyframes: {
        "shake-x": {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-4px)" },
          "40%, 80%": { transform: "translateX(4px)" },
        },
      },
      animation: {
        // Wrong OTP / wrong password feedback — respects reduced motion via globals.css
        "shake-x": "shake-x 320ms ease-in-out",
      },
    },
  },
} satisfies Config;

export default config;
