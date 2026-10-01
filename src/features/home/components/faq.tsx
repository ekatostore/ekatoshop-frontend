import { Plus } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";

import { CARD, Label, Section } from "./ui";

/** Native <details>: keyboard and screen-reader friendly with no script. */
export function Faq({ faq }: { faq: HomeContent["faq"] }) {
  return (
    <Section id="questions" labelledBy="faq-title" className="bg-home-surface">
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <Label>{faq.label}</Label>
            <h2 id="faq-title" className="mt-4 text-balance text-home-fg text-mkt-h2">
              {faq.heading}
            </h2>
            <p className="mt-4 text-home-muted text-mkt-body">
              {faq.lead}{" "}
              <Link href="/support" className="text-home-fg underline decoration-home-border-strong underline-offset-4 transition-colors hover:decoration-home-fg">
                Help & support
              </Link>
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 lg:col-span-8">
          {faq.items.map((item) => (
            <details key={item.q} className={cn(CARD, "group transition-shadow duration-200 open:shadow-home-lg")}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-2xl px-5 py-4 text-home-fg text-mkt-h3 transition-colors hover:text-home-muted sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-home-raised text-home-subtle">
                  <Plus className="size-3.5 transition-transform duration-200 group-open:rotate-45" aria-hidden />
                </span>
              </summary>
              <p className="max-w-[40rem] px-5 pr-14 pb-5 text-home-muted text-mkt-body sm:px-6 sm:pb-6">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
