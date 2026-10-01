"use client";

import { Bookmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type MouseEvent } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";
import { useSavedStore } from "@/stores";

/**
 * Bookmark toggle. Signed out, it sends the buyer to sign in (and back).
 * Signed in, the saved store owns the optimistic flip and the BFF call, so
 * every instance of the same campaign (grid card, detail header, saved list)
 * stays in sync without a refresh.
 */
export function SaveButton({
  campaignId,
  initialSavedId,
  isAuthed,
  nextPath,
  className,
}: {
  campaignId: string;
  initialSavedId: string | null;
  isAuthed: boolean;
  nextPath?: string;
  className?: string;
}) {
  const router = useRouter();
  const hydrate = useSavedStore((s) => s.hydrate);
  const toggleSaved = useSavedStore((s) => s.toggle);
  const saved = useSavedStore((s) => Boolean(s.ids[campaignId]));
  const pending = useSavedStore((s) => Boolean(s.pending[campaignId]));

  // Seed the store from the server payload; later hydrations never clobber a
  // flip the buyer has already made in this session.
  useEffect(() => {
    if (initialSavedId) hydrate({ [campaignId]: initialSavedId });
  }, [campaignId, initialSavedId, hydrate]);

  async function onClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    if (!isAuthed) {
      const next = nextPath ?? `/campaigns/${campaignId}`;
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }

    try {
      await toggleSaved(campaignId);
    } catch {
      toast.error("Couldn't update your saved list. Try again.");
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save for later"}
      className={cn(
        "grid size-9 place-items-center rounded-full bg-surface/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-surface disabled:opacity-60",
        className,
      )}
    >
      <Bookmark className={cn("size-[18px]", saved && "fill-accent text-accent")} />
    </button>
  );
}
