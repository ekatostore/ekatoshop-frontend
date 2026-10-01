import { cn } from "@/lib/cn";

/** Loading placeholder. Use explicit sizes; it animates a subtle pulse. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-box bg-background-modal", className)} aria-hidden />;
}
