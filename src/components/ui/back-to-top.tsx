"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

/**
 * Appears after about two screens of scrolling and glides back to the top.
 * On phones it floats just above the floating tab bar (never over it), frosted
 * to match; respects reduced motion (jumps instead).
 */
export function BackToTop({ className }: { className?: string }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > window.innerHeight * 2);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label="Back to top"
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
      className={cn(
        "fixed right-5 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-30 grid size-11 place-items-center rounded-full border border-border-card bg-surface/80 text-ink shadow-[var(--c-tab-shadow)] backdrop-blur-xl backdrop-saturate-150 transition-[opacity,transform] duration-200 lg:right-6 lg:bottom-6",
        "hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background-mobile",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
        className,
      )}
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
