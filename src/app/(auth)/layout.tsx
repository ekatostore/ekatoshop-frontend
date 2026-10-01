import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NOINDEX } from "@/lib/seo";

/** Sign-in, sign-up and password screens - kept out of search results. */
export const metadata: Metadata = { robots: NOINDEX };

/**
 * Customer auth frame. Each screen draws its own layout through AuthShell
 * (navy panel and form card on desktop, top bar or compact hero on phones) - 
 * no shop nav, nothing to distract from the one task.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-lp-bg">{children}</div>;
}
