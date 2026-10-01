import Link from "next/link";
import type { ReactNode } from "react";

import { RouteLine } from "@/features/landing/components/route-line";

/**
 * Staff auth frame: the customer pages' card on the same warm ground, with the
 * route motif behind it. The `/ops` tree is noindex (route gate), so none of
 * this is publicly discoverable.
 */
export default function OpsAuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-lp-bg text-lp-ink">
      <RouteLine className="-z-10 hidden md:block" fromClass="top-8 right-8" toClass="bottom-8 left-8" />
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-10 sm:px-6">
        <div className="eka-rise w-full max-w-[26rem] rounded-[20px] border border-lp-border bg-lp-surface p-6 shadow-[0_1px_2px_rgb(11_19_36/0.04),0_20px_48px_-28px_rgb(11_19_36/0.28)] sm:p-8">
          {children}
        </div>
        <p className="max-w-[26rem] text-center text-[13px] text-lp-faint">
          This sign-in is for Ekatostore staff. Buying something?{" "}
          <Link href="/login" className="font-medium text-lp-muted underline underline-offset-2 hover:text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
            Sign in to the shop
          </Link>
        </p>
      </div>
    </main>
  );
}
