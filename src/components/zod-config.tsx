"use client";

import "@/lib/zod-setup";

/** Loads the Zod setup (no 'unsafe-eval' probe) in every page's browser code. Renders nothing. */
export function ZodConfig() {
  return null;
}
