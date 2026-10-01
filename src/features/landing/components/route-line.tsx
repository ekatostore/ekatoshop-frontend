import { cn } from "@/lib/cn";

/**
 * The sea route a group buy travels, Shanghai to Tema.
 *
 * The port labels are real elements pinned to corners of the box that the
 * caller keeps empty (padding above/below content), so no content can ever
 * cover them at any screen size. The dashed line is an SVG stretched between
 * them; `vector-effect: non-scaling-stroke` keeps the dashes even when it
 * stretches. Decorative: hidden from screen readers.
 *
 * `page` draws on the landing background; `harbour` on navy.
 */
type Corner = "top-right" | "bottom-left" | "bottom-right";

const PATHS: Record<`${Corner}>${Corner}`, string> = {
  "top-right>bottom-left": "M 96 5 C 74 22, 84 40, 58 52 S 18 66, 5 95",
  "top-right>bottom-right": "M 94 6 C 52 26, 44 56, 70 72 S 96 86, 94 94",
  "bottom-left>bottom-right": "M 5 95 C 30 60, 70 60, 95 95",
  "bottom-right>bottom-left": "M 95 95 C 70 60, 30 60, 5 95",
  "top-right>top-right": "M 94 6 L 94 6",
  "bottom-left>bottom-left": "M 5 95 L 5 95",
  "bottom-right>bottom-right": "M 95 95 L 95 95",
  "bottom-left>top-right": "M 5 95 C 18 66, 74 22, 96 5",
  "bottom-right>top-right": "M 94 94 C 44 56, 52 26, 94 6",
};

export function RouteLine({
  variant = "page",
  from = "top-right",
  to = "bottom-left",
  fromClass,
  toClass,
  className,
}: {
  variant?: "page" | "harbour";
  from?: Corner;
  to?: Corner;
  /** Where the Shanghai label sits, e.g. "top-4 right-0". */
  fromClass: string;
  /** Where the Tema label sits, e.g. "bottom-8 left-0". */
  toClass: string;
  className?: string;
}) {
  const onDark = variant === "harbour";
  const chip = cn(
    "absolute flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[12px] leading-[18px]",
    onDark ? "border-on-solid/15 bg-on-solid/[0.08] text-on-solid/80 backdrop-blur-sm" : "border-lp-border bg-lp-surface text-lp-muted shadow-[0_1px_2px_rgb(11_19_36/0.06)]",
  );
  const dot = cn("size-1.5 rounded-full", onDark ? "bg-lp-marigold-fill" : "bg-lp-marigold");
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0", className)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <path
          d={PATHS[`${from}>${to}`]}
          fill="none"
          stroke={onDark ? "rgb(255 255 255 / 0.22)" : "var(--lp-route)"}
          strokeWidth="1.5"
          strokeDasharray="2 7"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className={cn(chip, fromClass)}>
        <span className={dot} />
        Shanghai
      </span>
      <span className={cn(chip, toClass)}>
        <span className={dot} />
        Tema
      </span>
    </div>
  );
}
