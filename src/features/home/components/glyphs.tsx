import type { ReactNode } from "react";

import type { GlyphName } from "../board";

/**
 * Product line illustrations: one 32-unit grid, 1.5 stroke, round joins, so
 * they read as a family. Drawn for Ekatostore - no stock icons.
 */
const PATHS: Record<GlyphName, ReactNode> = {
  laptop: (
    <>
      <rect x="7" y="6.5" width="18" height="12.5" rx="1.5" />
      <path d="M10.5 16h11" opacity=".5" />
      <path d="M3.5 22h25l-1.75 3h-21.5z" />
    </>
  ),
  ac: (
    <>
      <rect x="3.5" y="7.5" width="25" height="10" rx="2.5" />
      <path d="M7.5 14.5h17" />
      <path d="M10 21.5c1.2 1.1 1.2 2.4 0 3.5M16 21.5c1.2 1.1 1.2 2.4 0 3.5M22 21.5c1.2 1.1 1.2 2.4 0 3.5" opacity=".6" />
    </>
  ),
  freezer: (
    <>
      <rect x="3.5" y="11" width="25" height="14" rx="1.75" />
      <path d="M3.5 15.5h25" />
      <path d="M13 19.5h6" />
      <path d="M6.5 27.5v-2.5M25.5 27.5v-2.5" />
    </>
  ),
  solar: (
    <>
      <path d="M6.5 6.5h19l3 12h-25z" />
      <path d="M16 6.5v12M5 12.5h22" opacity=".6" />
      <path d="M16 18.5v6M11 25.5h10" />
    </>
  ),
  chair: (
    <>
      <rect x="10" y="3.5" width="12" height="11" rx="3" />
      <path d="M7.5 18h17" />
      <path d="M8 13.5v4.5M24 13.5v4.5" />
      <path d="M16 18v6M10.5 27.5 16 24l5.5 3.5" />
    </>
  ),
  microwave: (
    <>
      <rect x="3.5" y="7.5" width="25" height="17" rx="2" />
      <rect x="7" y="11" width="13.5" height="10" rx="1" />
      <circle cx="24.5" cy="12.5" r="1" />
      <circle cx="24.5" cy="16.5" r="1" />
      <path d="M23.5 21h2" />
    </>
  ),
};

export function Glyph({ name, className }: { name: GlyphName; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {PATHS[name]}
    </svg>
  );
}
