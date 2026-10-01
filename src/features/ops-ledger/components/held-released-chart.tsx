import { formatPesewasWhole } from "@/lib/format/money";

import type { DashboardWeek } from "../dashboard";

/**
 * "Held vs released, last 8 weeks": paired bars per ISO week - amber for
 * money newly held in escrow, green for money released to operations. Plain
 * DOM (no chart library), scales to the card width; a visually hidden table
 * carries the figures for screen readers.
 */
export function HeldReleasedChart({ weeks }: { weeks: DashboardWeek[] }) {
  const max = Math.max(1, ...weeks.flatMap((w) => [w.held, w.released]));
  const first = weeks[0]?.label ?? "";
  const last = weeks[weeks.length - 1]?.label ?? "";
  const empty = weeks.every((w) => w.held === 0 && w.released === 0);

  return (
    <section className="flex flex-col rounded-card border border-border-card bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-title text-ink">Held vs released, last 8 weeks</h2>
        <div className="flex items-center gap-3 text-caption" aria-hidden>
          <span className="inline-flex items-center gap-1.5 text-secondary-text">
            <span className="size-1.5 rounded-[1px] bg-signal-warn" /> Held
          </span>
          <span className="inline-flex items-center gap-1.5 text-signal-good">
            <span className="size-1.5 rounded-[1px] bg-signal-good" /> Released
          </span>
        </div>
      </div>

      {empty ? (
        <p className="py-10 text-center text-body text-secondary-text">No escrow movement in these weeks.</p>
      ) : (
        <div className="flex h-40 items-end gap-2 border-border-hairline border-b sm:h-44 sm:gap-4" aria-hidden>
          {weeks.map((w) => (
            <div key={w.label} className="flex h-full flex-1 items-end gap-0.5 sm:gap-1" title={`${w.label}: held ₵${formatPesewasWhole(w.held)}, released ₵${formatPesewasWhole(w.released)}`}>
              <div className="flex-1 rounded-t-[2px] bg-signal-warn" style={{ height: `${Math.max(1, (w.held / max) * 100)}%` }} />
              <div className="flex-1 rounded-t-[2px] bg-signal-good" style={{ height: `${Math.max(1, (w.released / max) * 100)}%` }} />
            </div>
          ))}
        </div>
      )}
      <div className="mt-2 flex justify-between font-mono text-caption text-muted" aria-hidden>
        <span>{first}</span>
        <span>{last}</span>
      </div>

      <table className="sr-only">
        <caption>Money held and released per week</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">Held (GHS)</th>
            <th scope="col">Released (GHS)</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.label}>
              <th scope="row">{w.label}</th>
              <td>{formatPesewasWhole(w.held)}</td>
              <td>{formatPesewasWhole(w.released)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
