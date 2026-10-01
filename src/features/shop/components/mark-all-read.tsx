"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { markAllNotificationsRead } from "../actions";

export function MarkAllRead() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { const r = await markAllNotificationsRead(); if (r.ok) router.refresh(); })} className="font-semibold text-accent text-body hover:underline disabled:opacity-50">
      {pending ? "Marking…" : "Mark all as read"}
    </button>
  );
}
