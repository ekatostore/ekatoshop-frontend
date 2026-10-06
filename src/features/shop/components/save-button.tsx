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
 *
 * `isAuthed` / `initialSavedId` are optional: list cards don't know them, so
 * the store loads the saved list once (ensureLoaded) and that request also
 * tells us whether the buyer is signed in.
 */
export function SaveButton({
  campaignId,
  initialSavedId,
  isAuthed,
  nextPath,
  className,
  size = "md",
}: {
  campaignId: string;
  initialSavedId?: string | null;
  isAuthed?: boolean;
  nextPath?: string;
  className?: string;
  /** "sm" for compact list rows. */
  size?: "md" | "sm";
}) {
  const router = useRouter();
  const hydrate = useSavedStore((s) => s.hydrate);
  const toggleSaved = useSavedStore((s) => s.toggle);
  const saved = useSavedStore((s) => Boolean(s.ids[campaignId]));
  const pending = useSavedStore((s) => Boolean(s.pending[campaignId]));
  const storeAuthed = useSavedStore((s) => s.authed);
  const ensureLoaded = useSavedStore((s) => s.ensureLoaded);
  const authed = isAuthed ?? storeAuthed;   // null = not known yet

  // Cards don't get the saved list from the server: load it once (shared by every button).
  useEffect(() => {
    if (isAuthed !== false) void ensureLoaded();
  }, [isAuthed, ensureLoaded]);

  // Seed the store from the server payload; later hydrations never clobber a
  // flip the buyer has already made in this session.
  useEffect(() => {
    if (initialSavedId) hydrate({ [campaignId]: initialSavedId });
  }, [campaignId, initialSavedId, hydrate]);

  async function onClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    const toLogin = () => router.push(`/login?next=${encodeURIComponent(nextPath ?? `/campaigns/${campaignId}`)}`);
    if (authed === false) {
      toLogin();
      return;
    }

    try {
      const nowSaved = await toggleSaved(campaignId);
      toast.success(nowSaved ? "Saved. Find it under Saved." : "Removed from saved.");
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 401 || status === 403) toLogin();   // signed out since the page loaded
      else toast.error("Couldn't update your saved list. Try again.");
    }
  }

  return (
    <button
      type="button"
      data-needs-network
      onClick={onClick}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save for later"}
      title={saved ? "Remove from saved" : "Save for later"}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-surface/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-surface disabled:opacity-60",
        size === "sm" ? "size-8" : "size-9",
        className,
      )}
    >
      <Bookmark className={cn(size === "sm" ? "size-4" : "size-[18px]", saved && "fill-accent text-accent")} aria-hidden />
    </button>
  );
}
