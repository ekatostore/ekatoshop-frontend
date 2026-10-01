import { forwardRef, type TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "min-h-24 w-full rounded-input-sm border bg-surface px-3 py-2.5 text-input-mobile outline-none lg:text-body",
        "placeholder:text-muted focus:ring-2 focus:ring-accent/15",
        invalid
          ? "border-callout-error-border focus:border-callout-error-border"
          : "border-border focus:border-accent",
        className,
      )}
      {...props}
    />
  );
});
