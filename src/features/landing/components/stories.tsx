import { Avatar } from "@/components/ui";

import { LANDING } from "../content";
import { Section } from "./section";

type Quote = (typeof LANDING.stories.quotes)[number];

function Byline({ q }: { q: Quote }) {
  // Wraps on narrow cards: the "Bought" pill drops below instead of squeezing the name.
  return (
    <figcaption className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
      <Avatar name={q.name} size="lg" className="bg-lp-raised font-semibold text-lp-ink" />
      <span className="flex min-w-[9rem] flex-1 flex-col">
        <span className="font-semibold text-[15px] text-lp-ink">{q.name}</span>
        <span className="text-[14px] text-lp-muted">{q.place}</span>
      </span>
      <span className="ml-auto shrink-0 rounded-full border border-lp-border px-2.5 py-1 text-[12px] text-lp-muted">Bought: {q.bought.toLowerCase()}</span>
    </figcaption>
  );
}

/** One featured quote, two beside it. */
export function Stories() {
  const s = LANDING.stories;
  const [featured, ...rest] = s.quotes;
  if (!featured) return null;
  return (
    <Section id="stories" title={s.title} className="bg-lp-surface/50">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <figure className="relative flex flex-col justify-between overflow-hidden rounded-[20px] border border-lp-border bg-lp-surface p-7 sm:p-9">
          <span aria-hidden className="-mb-6 block text-[88px] text-lp-marigold leading-none">“</span>
          <blockquote className="text-pretty font-medium text-[22px] text-lp-ink leading-[32px] tracking-[-0.01em] sm:text-[26px] sm:leading-[36px]">{featured.quote}</blockquote>
          <Byline q={featured} />
        </figure>
        <div className="grid gap-5">
          {rest.map((q) => (
            <figure key={q.name} className="flex flex-col justify-between rounded-[20px] border border-lp-border bg-lp-surface p-6 sm:p-7">
              <blockquote className="text-pretty text-[17px] text-lp-ink leading-[27px]">
                <span aria-hidden className="mr-1 text-[28px] text-lp-marigold leading-none">“</span>
                {q.quote}
              </blockquote>
              <Byline q={q} />
            </figure>
          ))}
        </div>
      </div>
    </Section>
  );
}
