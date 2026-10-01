import type { HomeContent } from "../content";
import { Cta, Kbd } from "./ui";

/** The page ends on the same tinted stage the hero sets the product on. */
export function Closing({ closing }: { closing: HomeContent["closing"] }) {
  return (
    <section aria-labelledby="closing-title" className="px-4 py-16 sm:px-5 sm:py-20 lg:px-6 lg:py-24">
      <div className="mx-auto grid max-w-[78rem] gap-8 rounded-[1.75rem] bg-home-stage p-7 sm:p-12 lg:grid-cols-12 lg:items-center lg:p-16">
        <div className="lg:col-span-7">
          <h2 id="closing-title" className="text-balance text-home-fg text-mkt-h2">
            {closing.heading}
          </h2>
          <p className="mt-3 max-w-[30rem] text-home-muted text-mkt-body">{closing.body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 lg:col-span-5 lg:justify-end">
          <Cta href={closing.primary.href}>{closing.primary.label}</Cta>
          <Cta href={closing.secondary.href} variant="secondary">
            {closing.secondary.label}
          </Cta>
        </div>
        <p className="flex items-center gap-2 font-mono text-home-subtle text-mkt-meta lg:col-span-12">
          Press <Kbd>/</Kbd> anywhere on this page to search products.
        </p>
      </div>
    </section>
  );
}
