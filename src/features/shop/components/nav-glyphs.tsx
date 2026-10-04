/**
 * Phone tab-bar icons (Lucide shapes). Outline when inactive; when active the
 * shape fills and its inner details (the house door, the box seams) are drawn
 * in the pill colour so they stay visible.
 */
const SHAPES = {
  home: {
    body: <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
    detail: <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />,
  },
  live: {
    body: (
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    ),
    detail: null,
  },
  browse: {
    body: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    detail: null,
  },
  orders: {
    body: <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />,
    detail: (
      <>
        <path d="M12 22V12" />
        <path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7" />
        <path d="m7.5 4.27 9 5.15" />
      </>
    ),
  },
} as const;

export type GlyphKey = keyof typeof SHAPES;

export function NavGlyph({ name, active }: { name: GlyphKey; active: boolean }) {
  const { body, detail } = SHAPES[name];
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <g fill={active ? "currentColor" : "none"} stroke="currentColor">{body}</g>
      {detail ? <g fill="none" stroke={active ? "var(--c-tab-pill)" : "currentColor"}>{detail}</g> : null}
    </svg>
  );
}
