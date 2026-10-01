"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type AccountTab = "profile" | "notifications" | "sessions";

const TABS: { value: AccountTab; label: string; href: string }[] = [
  { value: "profile", label: "Profile & security", href: "/ops/account" },
  { value: "notifications", label: "My notifications", href: "/ops/account?tab=notifications" },
  { value: "sessions", label: "Sessions", href: "/ops/account?tab=sessions" },
];

/** "My account" frame (wireframe 42): title, "Name · Role · email", actions, tabs. */
export function AccountFrame({
  tab,
  subtitle,
  actions,
  dirty,
  children,
}: {
  tab: AccountTab;
  subtitle: string;
  actions?: ReactNode;
  /** Unsaved changes - switching tab asks first. */
  dirty?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-card border border-border-card bg-surface">
      <header className="flex flex-col gap-3 px-4 pt-4 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-bold text-heading text-ink">My account</h1>
            <p className="break-words text-body text-secondary-text">{subtitle}</p>
          </div>
          {actions ? <div className="flex w-full gap-2 sm:w-auto">{actions}</div> : null}
        </div>
        <nav aria-label="Account sections" className="hide-scrollbar -mb-px flex gap-6 overflow-x-auto">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={t.href}
              aria-current={t.value === tab ? "page" : undefined}
              onClick={(e) => {
                if (dirty && t.value !== tab && !window.confirm("You have unsaved changes. Leave without saving?")) e.preventDefault();
              }}
              className={cn("whitespace-nowrap border-b-2 pb-2.5 text-body-lg", t.value === tab ? "border-accent font-bold text-ink" : "border-transparent font-medium text-muted hover:text-ink")}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="flex flex-col gap-4 border-border-hairline border-t bg-background-desktop p-3 sm:p-6">{children}</div>
    </section>
  );
}

export function AccountCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-border-card bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold text-title text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
