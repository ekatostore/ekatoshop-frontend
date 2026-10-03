"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/cn";

/** "Go back" - the previous page when there is one (same site), else `fallback`. */
export function BackButton({ fallback, className }: { fallback: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        const fromHere = typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
        if (fromHere && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
      className={cn("inline-flex items-center justify-center gap-2 rounded-btn border border-border-card bg-surface font-semibold text-ink transition-colors hover:bg-background-modal", className)}
    >
      <ArrowLeft className="size-4" aria-hidden />
      Go back
    </button>
  );
}
