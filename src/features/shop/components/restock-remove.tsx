"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { removeRestock } from "../actions";

export function RestockRemove({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { const r = await removeRestock(id); if (r.ok) router.refresh(); })} className="shrink-0 font-semibold text-body text-secondary-text hover:text-danger disabled:opacity-50">
      {pending ? "Removing…" : "Remove"}
    </button>
  );
}
