import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { calloutVariants, type CalloutVariantProps } from "./variants";

export interface CalloutProps extends CalloutVariantProps {
  title?: string;
  children?: ReactNode;
  className?: string;
}

export function Callout({ tone, title, children, className }: CalloutProps) {
  return (
    <div
      className={cn(calloutVariants({ tone }), className)}
      role={tone === "error" ? "alert" : "status"}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={cn(title && "mt-0.5")}>{children}</div> : null}
    </div>
  );
}
