import { MARIGOLD } from "@/components/brand/ekato-mark";

/**
 * Ekatostore mark: a spine and three bars stepping down in length, an "E" that
 * is also the price ladder (each tier shorter than the last). Marigold - the
 * brand gold of the main buttons - in both light and dark mode; pass `color` to
 * override (e.g. "currentColor").
 */
export function LogoMark({ className, color = MARIGOLD }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill={color}>
      <rect x="3" y="3" width="4.5" height="18" rx="1.25" />
      <rect x="3" y="3" width="18" height="4.5" rx="1.25" />
      <rect x="3" y="9.75" width="14" height="4.5" rx="1.25" />
      <rect x="3" y="16.5" width="10" height="4.5" rx="1.25" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="inline-flex items-center gap-2">
        <LogoMark className="size-[1.375rem]" />
        <span className="font-semibold tracking-[-0.03em]">Ekatostore</span>
      </span>
    </span>
  );
}
