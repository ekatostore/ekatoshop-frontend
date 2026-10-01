import Link from "next/link";

/** Calm empty / error state for lists. */
export function EmptyNote({ title, body, action }: { title: string; body?: string; action?: { href: string; label: string } }) {
  return (
    <div className="eka-rise flex flex-col items-center gap-2 rounded-card border border-border-card bg-surface px-6 py-10 text-center">
      <p className="font-semibold text-body-lg text-ink">{title}</p>
      {body ? <p className="max-w-sm text-body text-secondary-text">{body}</p> : null}
      {action ? (
        <Link href={action.href} className="mt-2 inline-flex h-10 items-center rounded-btn border border-border px-4 font-semibold text-body text-ink hover:bg-background-modal">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
