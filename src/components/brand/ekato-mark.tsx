/**
 * The official Ekatostore mark, drawn from public/brand/ekatostore-mark.svg:
 * a spine and three bars of 18 / 14 / 10 units (the price ladder) in marigold.
 * `missingLastStep` draws the last bar as a dashed outline (the 404 artwork).
 */
export const MARIGOLD = "#f2b233";
export const HARBOUR = "#0f1c33";

export function EkatoMark({ className, color = MARIGOLD, missingLastStep = false }: { className?: string; color?: string; missingLastStep?: boolean }) {
  return (
    <svg viewBox="0 0 18 18" className={className} aria-hidden>
      <rect x="0" y="0" width="4.5" height="18" rx="1.25" fill={color} />
      <rect x="0" y="0" width="18" height="4.5" rx="1.25" fill={color} />
      <rect x="0" y="6.75" width="14" height="4.5" rx="1.25" fill={color} />
      {missingLastStep ? (
        // Exactly where the last bar's visible part was (past the spine), dashed.
        <rect x="4.75" y="13.75" width="5.25" height="4" rx="1.1" fill="none" stroke={color} strokeWidth="0.5" strokeDasharray="1.1 0.8" opacity="0.85" />
      ) : (
        <rect x="0" y="13.5" width="10" height="4.5" rx="1.25" fill={color} />
      )}
    </svg>
  );
}
