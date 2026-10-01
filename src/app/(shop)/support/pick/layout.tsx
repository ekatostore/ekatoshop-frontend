import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NOINDEX } from "@/lib/seo";

/** Choosing an order for support - kept out of search results (robots.txt also asks crawlers to stay out). */
export const metadata: Metadata = { robots: NOINDEX };

export default function SupportPickLayout({ children }: { children: ReactNode }) {
  return children;
}
