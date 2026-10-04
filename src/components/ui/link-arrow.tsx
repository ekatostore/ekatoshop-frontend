import { ArrowLeft, ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

/**
 * The app's one arrow for links and rows ("Open campaign ->", "<- Settings").
 * An icon, not a typed "->" character: characters are drawn by each device's
 * font (iPhones show a long thin arrow), so they looked different everywhere.
 * Sized to the surrounding text and sits on its line - no layout changes needed.
 */
export function LinkArrow({ back = false, className }: { back?: boolean; className?: string }) {
  const Icon = back ? ArrowLeft : ArrowRight;
  return <Icon aria-hidden strokeWidth={2} className={cn("inline-block size-[1em] shrink-0 align-[-0.125em]", back ? "mr-1" : "ml-1", className)} />;
}
