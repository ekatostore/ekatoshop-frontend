import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { pillVariants, type PillVariantProps } from "./variants";

export function Pill({
  tone,
  children,
  className,
}: PillVariantProps & { children: ReactNode; className?: string }) {
  return <span className={cn(pillVariants({ tone }), className)}>{children}</span>;
}
