"use client";

import { format, parseISO } from "date-fns";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Textarea } from "@/components/ui";

import { addNote } from "../actions";
import type { CustomerNote } from "../types";

/** Staff notes: newest first, "+ Add note" expands a composer. */
export function StaffNotes({ customerId, notes, canEdit, limit }: { customerId: string; notes: CustomerNote[]; canEdit: boolean; limit?: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const sorted = [...notes].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const shown = limit ? sorted.slice(0, limit) : sorted;

  function save() {
    if (!body.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await addNote(customerId, body.trim());
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      setBody("");
      setOpen(false);
      toast.success("Note added");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2.5">
      {shown.length === 0 && !open ? <p className="text-body text-secondary-text">No notes yet.</p> : null}
      {shown.map((n) => (
        <article key={n.id} className="rounded-box border border-border-card px-3.5 py-3">
          <p className="whitespace-pre-wrap text-body text-ink">{n.body}</p>
          <p className="mt-1 font-mono text-caption text-secondary-text">
            {n.author_name || "Staff"} · {format(parseISO(n.created_at), "d MMM")}
          </p>
        </article>
      ))}
      {limit && sorted.length > limit ? <p className="text-caption text-secondary-text">+{sorted.length - limit} older on the Notes tab</p> : null}
      {canEdit ? (
        open ? (
          <div className="flex flex-col gap-2">
            {error ? <Callout tone="error">{error}</Callout> : null}
            <Textarea autoFocus aria-label="New note" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-20" placeholder="Only staff see this." />
            <div className="grid grid-cols-2 gap-2">
              <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button size="desktop" loading={pending} disabled={!body.trim()} onClick={save}>
                Save note
              </Button>
            </div>
          </div>
        ) : (
          <Button intent="ghost" size="desktop" block onClick={() => setOpen(true)}>
            + Add note
          </Button>
        )
      ) : null}
    </div>
  );
}
