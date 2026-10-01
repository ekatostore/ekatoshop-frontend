import { CornerDownRight } from "lucide-react";

import { LANDING } from "../content";
import { Section } from "./section";

/** A real sequence, so it's numbered - with the refund path as its own branch. */
export function HowItWorks() {
  const h = LANDING.how;
  return (
    <Section id="how-it-works" title={h.title} lead={h.lead} className="bg-lp-surface/50">
      <ol className="grid gap-px overflow-hidden rounded-[16px] border border-lp-border bg-lp-border sm:grid-cols-2 lg:grid-cols-4">
        {h.steps.map((s, i) => (
          <li key={s.title} className="flex flex-col gap-3 bg-lp-surface p-6 lg:p-7">
            <span aria-hidden className="grid size-9 place-items-center rounded-full border border-lp-border-strong font-mono font-semibold text-[14px] text-lp-ink">
              {i + 1}
            </span>
            <h3 className="font-semibold text-[18px] text-lp-ink leading-[24px]">{s.title}</h3>
            <p className="text-[15px] text-lp-muted leading-[24px]">{s.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex gap-4 rounded-[16px] border border-lp-border border-dashed p-6 lg:ml-[25%] lg:p-7">
        <CornerDownRight className="mt-0.5 size-5 shrink-0 text-lp-go" aria-hidden />
        <div>
          <h3 className="font-semibold text-[18px] text-lp-ink leading-[24px]">{h.refund.title}</h3>
          <p className="mt-2 max-w-[560px] text-[15px] text-lp-muted leading-[24px]">{h.refund.body}</p>
        </div>
      </div>
    </Section>
  );
}
