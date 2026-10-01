import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NOINDEX } from "@/lib/seo";

/** A private support conversation - kept out of search results (robots.txt also asks crawlers to stay out). */
export const metadata: Metadata = { robots: NOINDEX };

export default function SupportThreadLayout({ children }: { children: ReactNode }) {
  return children;
}
