"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";

import { cn } from "@/lib/cn";

import { markFeedItemRead } from "../account-actions";
import { ago, DOT, feedHref, type FeedItem } from "../feed";

/** The update list (designs: notifications desktop + mobile). Tapping an update opens it and marks it read. */
export function FeedList({ items, serverNow }: { items: FeedItem[]; serverNow: string }) {
  const [read, setRead] = useState<Set<string>>(new Set());
  const now = new Date(serverNow);
  return (
    <ul>
      {items.map((it, i) => {
        const unread = it.read_at === null && !read.has(it.id);
        const href = feedHref(it);
        const body = (
          <>
            <span aria-hidden className={cn("mt-2 size-2.5 shrink-0 rounded-full", DOT[it.kind])} />
            <span className="min-w-0 flex-1">
              <span className={cn("block text-body-lg text-ink leading-6", unread ? "font-bold" : "font-semibold")}>
                {unread ? <span className="sr-only">Unread: </span> : null}
                {it.title}
              </span>
              {it.body ? <span className="block text-body text-secondary-text">{it.body}</span> : null}
              <span className="mt-0.5 block font-mono text-caption text-muted lg:hidden" suppressHydrationWarning>{ago(it.created_at, now)}</span>
            </span>
            <span className="hidden shrink-0 font-mono text-caption text-muted lg:block" suppressHydrationWarning>{ago(it.created_at, now)}</span>
          </>
        );
        const cls = cn("flex gap-3.5 px-4 py-4 transition-colors lg:px-5", unread ? "bg-surface" : "bg-background-modal/40", href && "hover:bg-background-modal");
        return (
          <li key={it.id} className={cn("eka-rise", i > 0 && "border-border-hairline border-t")} style={{ "--i": Math.min(i, 8) } as CSSProperties}>
            {href ? (
              <Link
                href={href}
                className={cls}
                onClick={() => {
                  if (!unread) return;
                  setRead((s) => new Set(s).add(it.id));
                  void markFeedItemRead(it.id);
                }}
              >
                {body}
              </Link>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "Share your link" - the buyer's referral link, via the phone's share sheet or copied. */
export function ShareLinkButton({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (navigator.share) {
          try {
            await navigator.share({ text, url });
            return;
          } catch {
            /* cancelled */
          }
        }
        await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => undefined);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className="h-11 w-full rounded-btn border border-border bg-surface font-bold text-body text-ink transition-colors hover:bg-background-modal"
    >
      {copied ? "Link copied" : "Share your link"}
    </button>
  );
}
