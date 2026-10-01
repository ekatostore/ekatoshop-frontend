import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import type { HomeContent } from "../content";
import { LadderTile } from "./ladder-tile";
import { CARD, Dot, Section, SectionHeader, Tag } from "./ui";

function Tile({ title, body, className, children }: { title: string; body: string; className?: string; children: ReactNode }) {
  return (
    <article className={cn(CARD, "flex flex-col p-6 transition-shadow duration-200 hover:shadow-home-lg", className)}>
      <h3 className="text-home-fg text-mkt-h3">{title}</h3>
      <p className="mt-1.5 max-w-[32rem] text-home-muted text-mkt-small">{body}</p>
      <div className="mt-6 flex-1">{children}</div>
    </article>
  );
}

function Line({ k, v, strong = false }: { k: ReactNode; v: ReactNode; strong?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 rounded-lg px-3 py-2", strong ? "bg-home-inset" : "bg-home-raised")}>
      <dt className={strong ? "font-medium text-home-fg" : "text-home-muted"}>{k}</dt>
      <dd className={cn("font-mono tabular-nums", strong ? "font-medium text-home-fg" : "text-home-subtle")}>{v}</dd>
    </div>
  );
}

const STAGES = ["Factory", "Sea", "Customs", "Warehouse", "Door"];
const METHODS = ["MTN MoMo", "Telecel Cash", "AirtelTigo Money", "Visa", "Mastercard"];

/** Asymmetric bento: one large hands-on tile, four smaller ones that each show the product doing its job. */
export function Bento({ bento }: { bento: HomeContent["bento"] }) {
  return (
    <Section labelledBy="bento-title">
      <SectionHeader label={bento.label} id="bento-title" title={bento.heading} lead={bento.lead} />
      <div className="mt-12 grid gap-4 lg:grid-cols-6">
        <Tile title={bento.ladder.title} body={bento.ladder.body} className="lg:col-span-4 lg:row-span-2">
          <LadderTile {...bento.ladder} />
        </Tile>

        <Tile title={bento.held.title} body={bento.held.body} className="lg:col-span-2">
          <dl className="flex flex-col gap-1 text-[12.5px]">
            <Line k="Paid" v="₵4,250.00" />
            <Line
              k="Status"
              v={
                <span className="inline-flex items-center gap-1.5 font-sans text-home-accent">
                  <Dot tone="accent" /> Held
                </span>
              }
            />
            <Line k="Released" v="at target" />
          </dl>
        </Tile>

        <Tile title={bento.duty.title} body={bento.duty.body} className="lg:col-span-2">
          <dl className="flex flex-col gap-1 text-[12.5px]">
            <Line k="Laptop × 1" v="4,250.00" />
            <Line k="Duty and clearing" v={<span className="font-sans text-home-good">included</span>} />
            <Line k="Delivery, Accra" v="80.00" />
            <Line k="Total" v="₵4,330.00" strong />
          </dl>
        </Tile>

        <Tile title={bento.track.title} body={bento.track.body} className="lg:col-span-3">
          <ol aria-label="Shipment stages" className="grid grid-cols-5 gap-1.5">
            {STAGES.map((stage, i) => (
              <li key={stage} className="min-w-0">
                <span aria-hidden className={cn("block h-1 rounded-full", i < 2 ? "bg-home-good" : i === 2 ? "bg-home-accent" : "bg-home-inset")} />
                <span className={cn("mt-2 block truncate font-mono text-mkt-meta", i === 2 ? "text-home-fg" : "text-home-subtle")}>
                  {stage}
                  {i === 2 ? <span className="sr-only"> (current)</span> : null}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-center gap-2 text-[12.5px] text-home-muted">
            <Dot tone="accent" /> Clearing customs at Tema. Est. delivery 20–22 Sep.
          </p>
        </Tile>

        <Tile title={bento.refund.title} body={bento.refund.body} className="lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-home-raised px-3 py-2.5 text-[12.5px]">
            <span className="flex items-center gap-2.5">
              <Tag>RF-2210</Tag>
              <span className="font-mono text-home-fg tabular-nums">₵5,400.00</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-home-good">
              <Dot tone="good" /> Sent to MTN MoMo ••• 7788
            </span>
          </div>
          <p className="mt-4 font-mono text-home-subtle text-mkt-meta">pay with</p>
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Ways to pay">
            {METHODS.map((m) => (
              <li key={m}>
                <Tag>{m}</Tag>
              </li>
            ))}
          </ul>
        </Tile>
      </div>
    </Section>
  );
}
