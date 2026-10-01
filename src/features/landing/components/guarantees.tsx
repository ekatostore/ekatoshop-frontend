import { Lock, ReceiptText, RotateCcw, Route } from "lucide-react";

import { LANDING } from "../content";
import { Section } from "./section";

const ICON = { lock: Lock, receipt: ReceiptText, route: Route, refund: RotateCcw } as const;

export function Guarantees() {
  const g = LANDING.guarantees;
  return (
    <Section id="guarantees" title={g.title} className="bg-lp-surface/50">
      <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {g.items.map((item) => {
          const Icon = ICON[item.icon];
          return (
            <li key={item.title} className="flex flex-col gap-3 border-lp-border border-t pt-6">
              <Icon className="size-6 text-lp-ink" strokeWidth={1.75} aria-hidden />
              <h3 className="font-semibold text-[18px] text-lp-ink leading-[24px]">{item.title}</h3>
              <p className="text-[15px] text-lp-muted leading-[24px]">{item.body}</p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
