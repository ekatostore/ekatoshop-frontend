import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Page width and gutters shared by every band. */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)}>{children}</div>;
}

/** A landing band: one heading (named for screen readers), optional lead, then content. */
export function Section({
  id,
  title,
  lead,
  aside,
  children,
  className,
}: {
  id: string;
  title: string;
  lead?: string;
  /** Right-aligned beside the heading on wide screens (e.g. a "see all" link). */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-20 py-[72px] lg:py-28", className)}>
      <Container>
        <div className="mb-10 flex flex-col gap-4 lg:mb-14 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[640px]">
            <h2 id={`${id}-title`} className="text-balance font-semibold text-[30px] text-lp-ink leading-[36px] tracking-[-0.02em] sm:text-[40px] sm:leading-[46px]">
              {title}
            </h2>
            {lead ? <p className="mt-4 text-pretty text-[18px] text-lp-muted leading-[28px]">{lead}</p> : null}
          </div>
          {aside}
        </div>
        {children}
      </Container>
    </section>
  );
}

/** Primary / secondary calls to action, sized for thumbs. */
export function CtaLink({ href, children, variant = "primary", className, track }: { href: string; children: ReactNode; variant?: "primary" | "secondary" | "marigold" | "on-harbour"; className?: string; /** Analytics: where this button sits (e.g. "hero-primary"). */ track?: string }) {
  return (
    <a
      href={href}
      data-umami-event={track ? "Landing CTA" : undefined}
      data-umami-event-place={track}
      className={cn(
        "inline-flex h-12 items-center justify-center gap-2 rounded-[10px] px-5 font-semibold text-[15px] transition-[background-color,border-color,transform] active:translate-y-px",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-2 focus-visible:ring-offset-lp-bg",
        variant === "primary" && "bg-lp-ink text-lp-bg hover:bg-lp-ink/90",
        variant === "secondary" && "border border-lp-border-strong bg-lp-surface/60 text-lp-ink hover:bg-lp-surface",
        variant === "marigold" && "bg-lp-marigold-fill text-lp-harbour hover:bg-lp-marigold-fill/90 focus-visible:ring-offset-lp-harbour",
        variant === "on-harbour" && "border border-on-solid/25 text-on-solid hover:bg-on-solid/10 focus-visible:ring-offset-lp-harbour",
        className,
      )}
    >
      {children}
    </a>
  );
}
