import { Bell } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

/** Bell with an unread badge (S15). */
export function NotificationBell({ unread, className }: { unread: number; className?: string }) {
  return (
    <Link href="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className={cn("relative grid size-10 place-items-center rounded-btn", className)}>
      <Bell className="size-4" aria-hidden />
      {unread > 0 ? (
        <span aria-hidden className="eka-pop absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal-bad px-1 font-bold text-[10px] text-on-solid ring-2 ring-surface">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
