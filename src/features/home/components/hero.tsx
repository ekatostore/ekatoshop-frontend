import type { HomeContent } from "../content";
import { BoardPreview } from "./board-preview";
import { SearchShortcut } from "./search-shortcut";
import { Cta, Dot, Label } from "./ui";

/** Left-aligned and asymmetric: headline left, lead and actions beside it, then the product on a tinted stage. */
export function Hero({ hero, board }: { hero: HomeContent["hero"]; board: HomeContent["board"] }) {
  return (
    <section aria-labelledby="hero-title" className="px-4 pb-16 sm:px-5 lg:px-6 lg:pb-24">
      <div className="mx-auto max-w-desktop-frame px-1 pt-14 sm:px-0 sm:pt-20 lg:pt-24">
        <p className="inline-flex items-center gap-2 rounded-full bg-home-surface px-3 py-1.5 font-mono text-home-subtle text-mkt-meta shadow-home">
          <Dot tone="good" />
          {hero.status}
        </p>
        <div className="mt-7 grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-10">
          <h1 id="hero-title" className="text-home-fg text-mkt-display lg:col-span-7">
            {hero.headline.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <div className="lg:col-span-5 lg:pb-1.5">
            <p className="max-w-[30rem] text-home-muted text-mkt-lead">{hero.lead}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Cta href={hero.primary.href}>{hero.primary.label}</Cta>
              <SearchShortcut label={hero.search} />
            </div>
          </div>
        </div>
      </div>

      {/* The product on a tinted stage - a touch wider than the text column. */}
      <div className="mx-auto mt-12 max-w-[78rem] rounded-[1.75rem] bg-home-stage p-2 sm:mt-16 sm:p-5 lg:p-8">
        <BoardPreview {...board} />
      </div>

      <div className="mx-auto mt-10 flex max-w-desktop-frame flex-col gap-4 px-1 sm:flex-row sm:items-center sm:gap-8 sm:px-0">
        <Label className="shrink-0">{hero.payments.label}</Label>
        <ul className="flex flex-wrap gap-x-7 gap-y-2" aria-label="Ways to pay">
          {hero.payments.methods.map((m) => (
            <li key={m} className="font-semibold text-[14px] text-home-faint tracking-[-0.01em]">
              {m}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
