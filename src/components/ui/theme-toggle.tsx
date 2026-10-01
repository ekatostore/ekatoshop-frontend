"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import type { ComponentType } from "react";

import { cn } from "@/lib/cn";
import { useTheme, type Theme } from "@/providers/theme-provider";

const OPTIONS: { value: Theme; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

/**
 * Light / dark / system control.
 * - `pill` (default): the bordered segmented control used on the shop account page.
 * - `inline`: borderless icon trio for a menu row ("Appearance ☀ ☾ ▭").
 */
export function ThemeToggle({ variant = "pill", className }: { variant?: "pill" | "inline"; className?: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn(
        // w-fit: in a flex column (the footer on phones) the switch would otherwise stretch full width.
        "inline-flex w-fit items-center gap-0.5",
        variant === "pill" && "rounded-full border border-border bg-surface p-0.5",
        className,
      )}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "grid place-items-center text-secondary-text transition-colors duration-150 hover:text-ink",
              variant === "pill" ? "size-7 rounded-full" : "size-7 rounded-input-sm hover:bg-background-modal",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              active && (variant === "pill" ? "bg-surface text-ink shadow-sm ring-1 ring-border-card" : "bg-background-modal text-ink ring-1 ring-border"),
            )}
          >
            <Icon className="size-3.5" />
          </button>
        );
      })}
    </div>
  );
}
