"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useUiStore } from "@/stores";

export const PAGE_BAR_TITLE_ID = "ops-page-bar-title";
export const PAGE_BAR_ACTIONS_ID = "ops-page-bar-actions";

/**
 * Lets a page put its own title/breadcrumb and primary actions into the
 * console top bar, as the designs do ("Campaign dashboard … Search · + New
 * campaign · avatar"). Server pages render it like any component; it portals
 * into the two slots TopNav exposes - title on the left, actions between the
 * search box and the account menu. While one is mounted, TopNav hides its
 * default breadcrumb.
 */
export function OpsPageBar({
  title,
  actions,
  compactSearch = false,
}: {
  title: ReactNode;
  actions?: ReactNode;
  /** Collapse the search field to an icon below 2xl - for bars with several actions (detail, create). */
  compactSearch?: boolean;
}) {
  const [slots, setSlots] = useState<{ title: HTMLElement | null; actions: HTMLElement | null }>({
    title: null,
    actions: null,
  });
  const mountPageBar = useUiStore((s) => s.mountPageBar);

  useEffect(() => {
    setSlots({
      title: document.getElementById(PAGE_BAR_TITLE_ID),
      actions: document.getElementById(PAGE_BAR_ACTIONS_ID),
    });
    return mountPageBar({ compactSearch });
  }, [mountPageBar, compactSearch]);

  return (
    <>
      {slots.title ? createPortal(title, slots.title) : null}
      {slots.actions && actions ? createPortal(actions, slots.actions) : null}
    </>
  );
}

/** Title + optional breadcrumb and badge, sized for the bar. */
export function PageBarTitle({
  title,
  crumbs,
  badge,
}: {
  title: ReactNode;
  crumbs?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center">
      {crumbs ? <div className="truncate text-caption leading-4 text-secondary-text">{crumbs}</div> : null}
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="truncate font-bold text-title-lg text-ink sm:text-heading">{title}</h1>
        {badge ? <span className="hidden shrink-0 sm:inline-flex">{badge}</span> : null}
      </div>
    </div>
  );
}
