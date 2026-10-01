import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";

/**
 * IBM Plex Sans (text) and IBM Plex Mono (numbers, codes, table heads) for the
 * whole app - storefront and Ops console alike.
 *
 * next/font downloads the files once at build time and serves them from our
 * own domain: visitors never contact Google, there's no layout shift (it
 * generates a size-matched fallback), and every device renders the same
 * typeface. The build machine needs internet access; to build fully offline,
 * switch to next/font/local with the .woff2 files committed under src/app/fonts/.
 *
 * The variables feed Tailwind's `font-sans` / `font-mono` (tailwind.config.ts).
 * globals.css keeps a low-priority fallback stack for tests and tooling.
 */
export const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-plex-sans",
});

export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plex-mono",
});

export const fontVariables = `${plexSans.variable} ${plexMono.variable}`;
