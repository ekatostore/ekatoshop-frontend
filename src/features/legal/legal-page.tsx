import { format, parseISO } from "date-fns";
import Link from "next/link";

import type { LegalDoc } from "./types";

/**
 * A legal document: header, "the short version", then the full text with a
 * sticky contents list on wide screens. Sections are numbered because people
 * refer to them ("section 5"). Prints cleanly.
 */
export function LegalPage({ doc, related }: { doc: LegalDoc; related: { href: string; label: string }[] }) {
  return (
    <article className="mx-auto flex w-full max-w-[1040px] flex-col gap-5">
      <header className="rounded-card border border-border-card bg-surface p-5 sm:p-8">
        <h1 className="text-balance font-bold text-[28px] text-ink leading-[34px] tracking-[-0.02em] sm:text-[36px] sm:leading-[42px]">{doc.title}</h1>
        <p className="mt-2 text-body text-muted">Last updated {format(parseISO(doc.updated), "d MMMM yyyy")}</p>
        <p className="mt-4 max-w-[68ch] text-pretty text-body-lg text-secondary-text leading-7">{doc.intro}</p>
        <nav aria-label="Related policies" className="mt-5 flex flex-wrap gap-2 print:hidden">
          {related.map((r) => (
            <Link key={r.href} href={r.href} className="rounded-full border border-border bg-surface px-3.5 py-1.5 font-medium text-body text-ink hover:bg-background-modal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              {r.label}
            </Link>
          ))}
        </nav>
      </header>

      {doc.summary.length ? (
        <section aria-labelledby="short-version" className="rounded-card border border-callout-info-border bg-callout-info p-5 sm:p-7">
          <h2 id="short-version" className="font-bold text-callout-info-fg text-title-lg">The short version</h2>
          <ul className="mt-3 flex max-w-[72ch] list-disc flex-col gap-2 pl-5 text-body-lg text-callout-info-fg leading-7 marker:text-callout-info-fg/60">
            {doc.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="On this page" className="hidden lg:block print:hidden">
          <div className="sticky top-24">
            <p className="mb-3 font-semibold text-body text-ink">On this page</p>
            <ol className="flex flex-col gap-1.5 border-border-hairline border-l">
              {doc.sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ml-px block border-transparent border-l py-0.5 pl-3 text-body text-secondary-text hover:border-ink hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <div className="rounded-card border border-border-card bg-surface p-5 sm:p-8">
          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24 border-border-hairline border-b py-6 first:pt-0 last:border-b-0 last:pb-0">
              <h2 id={`${s.id}-title`} className="font-bold text-ink text-title-lg">
                <span className="mr-2 font-mono text-muted">{i + 1}.</span>
                {s.title}
              </h2>
              <div className="mt-3 flex max-w-[72ch] flex-col gap-3 text-body-lg text-secondary-text leading-7">
                {s.blocks.map((b, j) =>
                  typeof b === "string" ? (
                    <p key={j}>{b}</p>
                  ) : (
                    <ul key={j} className="flex list-disc flex-col gap-2 pl-5 marker:text-muted">
                      {b.list.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ),
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
