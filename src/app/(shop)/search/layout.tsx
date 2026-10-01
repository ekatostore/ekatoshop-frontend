import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NOINDEX } from "@/lib/seo";

/** Search results (endless combinations; the shop pages are indexed instead) - kept out of search results (robots.txt also asks crawlers to stay out). */
export const metadata: Metadata = { robots: NOINDEX };

export default function SearchLayout({ children }: { children: ReactNode }) {
  return children;
}
