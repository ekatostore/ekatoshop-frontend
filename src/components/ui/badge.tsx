import { cn } from "@/lib/cn";

/** Small count badge for nav items (unread notifications, open tickets). */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "inline-grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-primary-foreground",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
