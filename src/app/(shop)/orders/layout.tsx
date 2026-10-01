import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NOINDEX } from "@/lib/seo";

/** A buyer's own orders - kept out of search results (robots.txt also asks crawlers to stay out). */
export const metadata: Metadata = { robots: NOINDEX };

export default function OrdersLayout({ children }: { children: ReactNode }) {
  return children;
}
