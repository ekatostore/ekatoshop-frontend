import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Phone top bar: "← Title" with an optional action on the right. Full-bleed inside the shop's padded main. */
export function MobileBar({ title, backHref, right }: { title: ReactNode; backHref: string; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-30 -mx-4 -mt-5 mb-3 border-border-hairline border-b bg-surface pt-safe lg:hidden">
      <div className="flex h-12 items-center gap-1 px-2">
        <Link href={backHref} aria-label="Back" className="grid size-10 place-items-center rounded-btn text-ink hover:bg-background-modal">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1 truncate font-semibold text-title text-ink">{title}</div>
        {right}
      </div>
    </div>
  );
}
