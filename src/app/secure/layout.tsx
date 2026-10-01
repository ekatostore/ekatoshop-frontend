import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NOINDEX } from "@/lib/seo";

/** One-time secure links - kept out of search results (robots.txt also asks crawlers to stay out). */
export const metadata: Metadata = { robots: NOINDEX };

export default function SecureLayout({ children }: { children: ReactNode }) {
  return children;
}
