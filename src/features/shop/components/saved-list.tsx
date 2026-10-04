"use client";

import { Bookmark, Clock, Package } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";
import { useSavedStore } from "@/stores";

import { ghs } from "../campaign-math";
import { savedView, splitSaved } from "../saved-cards";
import type { SavedCampaign } from "../types";
import { Chip, ProgressTicks } from "./campaign-ui";
import Image from "next/image";

/**
 * Saved group buys as cards: photo, status, price, progress and when it closes,
 * still-open ones first. Removing goes through the shared saved store (so every
 * bookmark on the site updates) and can be undone from the toast.
 */
export function SavedList({ initial, serverNow }: { initial: SavedCampaign[]; serverNow: string }) {
  const [rows, setRows] = useState(initial);
  const hydrate = useSavedStore((s) => s.hydrate);
  const toggle = useSavedStore((s) => s.toggle);
  const now = useMemo(() => new Date(serverNow), [serverNow]);

  // Seed the store, so bookmarks elsewhere agree with this list.
  useEffect(() => {
    hydrate(Object.fromEntries(initial.map((r) => [r.campaign, r.id])));
  }, [initial, hydrate]);

  async function remove(row: SavedCampaign) {
    setRows((current) => current.filter((r) => r.id !== row.id));
    try {
      await toggle(row.campaign);
      toast.success("Removed from saved", {
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              await toggle(row.campaign);
              const id = useSavedStore.getState().ids[row.campaign] ?? row.id;
              setRows((current) => [
                { ...row, id },
                ...current.filter((r) => r.campaign !== row.campaign),
              ]);
            } catch {
              toast.error("Couldn’t put it back. Find it again from Live.");
            }
          },
        },
      });
    } catch {
      setRows((current) => (current.some((r) => r.id === row.id) ? current : [row, ...current]));
      toast.error("Couldn’t remove that. Try again.");
    }
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-card border border-border-card bg-surface px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-background-modal text-secondary-text">
          <Bookmark className="size-6" aria-hidden />
        </span>
        <p className="mt-4 text-body-lg font-semibold text-ink">Nothing saved yet</p>
        <p className="mt-1 max-w-sm text-body text-secondary-text">
          Tap the bookmark on any group buy to keep it here, and come back before it closes.
        </p>
        <Link
          href="/live"
          className="mt-5 inline-flex h-11 items-center rounded-btn bg-primary px-5 text-body font-semibold text-primary-foreground hover:opacity-90"
        >
          Browse live group buys
        </Link>
      </div>
    );
  }

  const { open, closed } = splitSaved(rows, now);
  return (
    <div className="flex flex-col gap-8">
      {open.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {open.map((row, i) => (
            <SavedCard key={row.id} row={row} now={now} index={i} onRemove={remove} />
          ))}
        </ul>
      ) : (
        <p className="rounded-card border border-border-card bg-surface px-5 py-4 text-body text-secondary-text">
          None of your saved group buys are open right now.{" "}
          <Link href="/live" className="font-semibold text-accent hover:underline">
            See what’s live
          </Link>
        </p>
      )}
      {closed.length > 0 ? (
        <section aria-labelledby="saved-closed" className="flex flex-col gap-3">
          <h2 id="saved-closed" className="text-body font-semibold text-secondary-text">
            No longer open
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {closed.map((row, i) => (
              <SavedCard
                key={row.id}
                row={row}
                now={now}
                index={open.length + i}
                onRemove={remove}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function SavedCard({
  row,
  now,
  index,
  onRemove,
}: {
  row: SavedCampaign;
  now: Date;
  index: number;
  onRemove: (row: SavedCampaign) => void;
}) {
  const c = row.campaign_card;
  const v = savedView(c, now);
  const href = `/campaigns/${row.campaign}`;
  const price = c?.unit_price_ghs ? Number(c.unit_price_ghs) : null;

  return (
    <li
      className={cn(
        "eka-rise group relative flex flex-col overflow-hidden rounded-card border border-border-card bg-surface shadow-[0_1px_2px_rgb(15_28_51/0.05)] transition-[transform,box-shadow] duration-200",
        v.open ? "hover:-translate-y-0.5 hover:shadow-md" : "opacity-80",
      )}
      style={{ ["--i" as string]: Math.min(index, 8) }}
    >
      <div className="relative aspect-[16/10] overflow-hidden border-b border-border-hairline bg-background-modal">
        {c?.image_url ? (
          <Image
            src={c.image_url}
            alt=""
            loading="lazy"
            className={cn(
              "h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]",
              !v.open && "grayscale",
            )}
          />
        ) : (
          <span className="grid h-full w-full place-items-center text-muted">
            <Package className="size-8" aria-hidden />
          </span>
        )}
        <div className="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
          <Chip tone={v.tone} overlay>
            {v.label}
          </Chip>
          <button
            type="button"
            onClick={() => onRemove(row)}
            aria-label={`Remove ${row.campaign_title} from saved`}
            title="Remove from saved"
            className="relative z-[2] grid size-9 shrink-0 place-items-center rounded-full bg-surface/90 shadow-sm backdrop-blur transition-colors hover:bg-surface"
          >
            <Bookmark className="size-[18px] fill-accent text-accent" aria-hidden />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="line-clamp-2 text-body-lg leading-snug font-semibold text-ink">
          {/* The whole card opens the group buy; the bookmark sits above this link. */}
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
            {row.campaign_title}
          </Link>
        </h3>

        {price !== null ? (
          <p className="flex items-baseline gap-1.5">
            <span className="font-mono text-body-lg font-bold text-ink tabular-nums">
              {ghs(price)}
            </span>
            <span className="text-caption text-muted">per unit</span>
          </p>
        ) : null}

        {c && c.moq_target > 0 ? (
          <div className="flex flex-col gap-1.5">
            <ProgressTicks value={v.pct} tone={v.pct >= 100 ? "good" : "warn"} />
            <p className="flex justify-between gap-2 text-caption text-secondary-text">
              <span className="tabular-nums">{v.units}</span>
              <span className="tabular-nums">{v.pct}%</span>
            </p>
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-caption",
              v.open ? "text-secondary-text" : "text-muted",
            )}
          >
            <Clock className="size-3.5" aria-hidden />
            {v.when}
          </span>
          {v.open ? (
            <Link
              href={`${href}?join=1`}
              className="relative z-[1] inline-flex h-9 items-center rounded-btn bg-primary px-4 text-body font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Join
            </Link>
          ) : (
            <span className="relative z-[1] text-body font-semibold text-accent">View</span>
          )}
        </div>
      </div>
    </li>
  );
}
