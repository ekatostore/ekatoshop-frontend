"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui";

import { undoCancel } from "../actions";

/** "Cancelling in 4:32 - Undo": nothing has happened yet, so undoing costs nothing. */
export function UndoCancel({ orderId, until }: { orderId: string; until: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(() => Math.max(0, Date.parse(until) - Date.now()));
  const [pending, start] = useTransition();
  useEffect(() => {
    const t = window.setInterval(() => {
      const ms = Math.max(0, Date.parse(until) - Date.now());
      setLeft(ms);
      if (ms === 0) {
        window.clearInterval(t);
        window.setTimeout(() => router.refresh(), 4000);
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [until, router]);
  if (left === 0) return null;
  const mm = Math.floor(left / 60000);
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
  return (
    <section role="status" className="flex flex-wrap items-center gap-3 rounded-card border border-signal-warn/40 bg-signal-warn/10 p-4">
      <p className="flex-1 text-body text-ink">
        Cancelling in <span className="font-bold font-mono tabular-nums">{mm}:{ss}</span>. Changed your mind?
      </p>
      <Button
        intent="secondary"
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await undoCancel(orderId);
            if (!r.ok) return void toast.error(r.error.detail);
            toast.success("Cancellation undone - your order is still on");
            router.refresh();
          })
        }
      >
        Undo
      </Button>
    </section>
  );
}
