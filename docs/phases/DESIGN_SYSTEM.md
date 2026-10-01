# ekatostore — Design System Config

Verified: compiled with `tailwindcss@4.3` + `@tailwindcss/cli` and type-checked with `tsc --strict`.

## Files and where they go

| File | Destination | Purpose |
|---|---|---|
| `tailwind.config.ts` | project root | Maps every token to Tailwind utilities |
| `src/styles/tokens.ts` | `src/styles/` | **Single source of truth** — hex values live only here (also imported by Recharts later) |
| `src/app/globals.css` | replaces the generated one | Loads Tailwind v4 + the TS config via `@config`, base layer, custom utilities |
| `src/app/fonts.ts` | `src/app/` | IBM Plex Sans / Mono via `next/font` (self-hosted, zero CLS) |
| `src/app/layout.tsx` | replaces the generated one | Applies font variables, viewport, theme colour |
| `src/lib/cn.ts` | `src/lib/` | `clsx` + `tailwind-merge`, taught our custom `text-*` / `rounded-*` scales |
| `src/components/ui/variants.ts` | `src/components/ui/` | `cva` recipes for Button, Pill, Callout, Input — RSC-safe (no client code) |
| `postcss.config.mjs` | project root | `@tailwindcss/postcss` |
| `.prettierrc.json` | project root | Auto-sorts Tailwind classes (incl. inside `cn()` / `cva()`) |

## Why `tailwind.config.ts` still works on Tailwind v4

Your `package.json` is on Tailwind v4, which is CSS-first. v4 still loads a JS/TS config when the stylesheet opts in with `@config "../../tailwind.config.ts";` — that's what `globals.css` does. You get the requested `tailwind.config.ts` without fighting v4. (If you'd rather go pure-CSS `@theme`, the tokens file makes that a mechanical swap — see Clarifications, D1.)

## Class cheat-sheet

| Spec | Utility |
|---|---|
| Ink / primary fill | `bg-primary text-primary-foreground`, text `text-ink` |
| Secondary text / hint | `text-secondary-text` / `text-muted` |
| Link / active accent | `text-accent` |
| Grounds | `bg-background-mobile` · `bg-background-desktop` · `bg-background-modal` · `bg-surface` |
| Tables | `bg-table-head` · `bg-table-footer` · header type: `type-table-head` |
| Borders | `border-border` (default) · `border-border-hairline` · `border-border-card` |
| Hatch placeholder | `bg-hatch` |
| Pills | `bg-pill-{good,warn,bad,neutral}` + `text-pill-{tone}-fg` (or `pillVariants({ tone })`) |
| Callouts | `bg-callout-{tone}` `border-callout-{tone}-border` `text-callout-{tone}-fg` (or `calloutVariants`) |
| Danger button | `border-danger-border text-danger bg-surface` |
| Toggle | `bg-toggle-on` · `bg-toggle-off` · `bg-toggle-knob` |
| Progress | `bg-progress-track` · `bg-progress-fill` · `bg-progress-complete` |
| Modal shadow | `shadow-modal` |
| Radii | `rounded-input-sm` 6 · `rounded-input` 7 · `rounded-btn-desktop` 8 · `rounded-box` 9 · `rounded-btn` 10 · `rounded-card-sm` 11 · `rounded-card` / `rounded-modal` 12 · `rounded-chip` 99 |
| Heights | `h-btn-mobile` 48 · `h-btn-desktop` 34 · `h-input-mobile` 48 · `h-input-desktop` 36 · `h-otp-cell` 48 |
| Type scale | `text-micro` 10.5 · `caption` 11 · `label` 11.5 · `body-sm` 12 · `body` 12.5 · `body-lg` 13 · `title` 14 · `title-lg` 15 · `input-mobile` 16 · `heading` 18 · `display` 20 · `display-lg` 28 · `btn-desktop` 12/600 |
| Fonts | `font-sans` (default) · `font-mono` (IDs, ₵ amounts, phones — tabular numerals applied automatically) |

## Decisions baked in (flag any you disagree with)

1. **Desktop breakpoint = `lg` (1024px)** for the 48→34px button switch. Tablets in portrait stay on touch-sized 48px controls; the wireframes only show 390 and 1180 frames.
2. **Mobile inputs are 16px text.** The wireframes show ~13–14px, but iOS Safari zooms the page on focus below 16px. Desktop inputs drop to 13px.
3. **Type scale extracted from the wireframes** (they use ~25 distinct sizes; I collapsed them to 12 named steps).
4. `type-table-head` is named `type-*` rather than `text-*` because `text-table-head` is already the colour utility for `#f8fafc`.
5. Tailwind v4 changed the default border colour to `currentColor`; `globals.css` restores `#e2e7ee` so a bare `border` matches the spec.
6. Always compose recipes through `cn()` (e.g. `cn(buttonVariants({ intent: "link" }), className)`) so conflicting classes resolve correctly.
