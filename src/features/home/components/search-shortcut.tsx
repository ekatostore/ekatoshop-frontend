"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Kbd } from "./ui";

/** "Search products /" - and the shortcut is real: press / anywhere on the page (outside a field). */
export function SearchShortcut({ label }: { label: string }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      router.push("/search");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  return (
    <Link
      href="/search"
      aria-keyshortcuts="/"
      className="inline-flex h-10 items-center gap-2.5 rounded-lg bg-home-surface pr-2 pl-3.5 font-medium text-[14px] text-home-muted tracking-[-0.01em] shadow-home transition-[color,box-shadow] hover:text-home-fg hover:shadow-home-lg focus-visible:outline-2 focus-visible:outline-home-accent focus-visible:outline-offset-2"
    >
      <Search className="size-4" aria-hidden />
      {label}
      <Kbd>/</Kbd>
    </Link>
  );
}
