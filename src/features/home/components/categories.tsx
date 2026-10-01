import Link from "next/link";

import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";
import { Glyph } from "./glyphs";
import { CARD, Section, SectionHeader } from "./ui";

/** Six doors into the catalogue: a swipe row on phones, a grid from tablets up. */
export function Categories({ categories }: { categories: HomeContent["categories"] }) {
  return (
    <Section labelledBy="categories-title">
      <SectionHeader label={categories.label} id="categories-title" title={categories.heading} lead={categories.lead} />
      <ul className="-mx-5 mt-10 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:mt-12 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {categories.items.map((c) => (
          <li key={c.name} className="w-[42%] shrink-0 snap-start sm:w-[30%] md:w-auto">
            <Link
              href={c.href}
              className={cn(CARD, "group flex h-full flex-col gap-8 p-4 transition-shadow duration-200 hover:shadow-home-lg focus-visible:outline-2 focus-visible:outline-home-accent focus-visible:outline-offset-2 sm:p-5")}
            >
              <span className="grid aspect-[4/3] place-items-center rounded-xl bg-home-raised text-home-subtle transition-colors duration-200 group-hover:bg-home-accent-soft group-hover:text-home-accent">
                <Glyph name={c.glyph} className="size-11" />
              </span>
              <span className="px-1">
                <span className="block font-medium text-[14px] text-home-fg tracking-[-0.01em]">{c.name}</span>
                <span className="mt-0.5 block text-home-muted text-mkt-small">{c.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
