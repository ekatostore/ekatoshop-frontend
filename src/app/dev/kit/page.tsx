import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Callout, Pill } from "@/components/ui";
import { formatGhs, formatGhsCompact, formatProgress } from "@/lib/format/money";
import { formatCountdown, formatDateTime, timeRemaining } from "@/lib/format/date";
import { maskPhone } from "@/lib/format/phone";

import { ApiProbe } from "./api-probe";
import { KitInteractive } from "./kit-interactive";

export const metadata = { title: "UI kit" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border-card bg-surface p-5">
      <h2 className="mb-4 font-semibold text-heading">{title}</h2>
      {children}
    </section>
  );
}

/** Dev-only: 404s in production so it can never ship as a reachable page. */
export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();

  const deadline = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString();

  return (
    <main className="mx-auto flex max-w-desktop-frame flex-col gap-5 p-4 lg:p-8">
      <header>
        <h1 className="font-semibold text-display-lg">Ekatostore UI kit</h1>
        <p className="text-secondary-text">
          Phase 0 primitives. Check every state here at 390px and 1180px before using one in a
          screen.
        </p>
      </header>

      <Section title="API probe">
        <ApiProbe />
      </Section>

      <Section title="Interactive">
        <KitInteractive />
      </Section>

      <Section title="Status pills">
        <div className="flex flex-wrap gap-2">
          <Pill tone="good">Target met</Pill>
          <Pill tone="warn">Closing soon</Pill>
          <Pill tone="bad">Failed</Pill>
          <Pill tone="neutral">Draft</Pill>
        </div>
      </Section>

      <Section title="Callouts">
        <div className="flex flex-col gap-3">
          <Callout tone="info" title="Why we need your number">
            It&apos;s how we tell you the moment a group target is met, and where Mobile Money
            refunds go if a campaign fails.
          </Callout>
          <Callout tone="warn" title="Session expired">
            Staff sessions end after 8 hours of inactivity. Sign in again to continue.
          </Callout>
          <Callout tone="error" title="That code didn&apos;t work">
            Wrong or expired code. You have 2 attempts left.
          </Callout>
          <Callout tone="success" title="Password updated">
            Two other devices were signed out.
          </Callout>
        </div>
      </Section>

      <Section title="Formatters">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 font-mono text-body">
          <dt className="text-secondary-text">formatGhs</dt>
          <dd>{formatGhs("97240.5")}</dd>
          <dt className="text-secondary-text">formatGhs (whole)</dt>
          <dd>{formatGhs("13820", { decimals: false })}</dd>
          <dt className="text-secondary-text">formatGhsCompact</dt>
          <dd>{formatGhsCompact(1_300_000)}</dd>
          <dt className="text-secondary-text">formatProgress</dt>
          <dd>{formatProgress(0.78)}</dd>
          <dt className="text-secondary-text">timeRemaining</dt>
          <dd>{timeRemaining(deadline).label}</dd>
          <dt className="text-secondary-text">formatCountdown</dt>
          <dd>{formatCountdown(38)}</dd>
          <dt className="text-secondary-text">formatDateTime</dt>
          <dd>{formatDateTime("2026-09-15T09:12:00Z")}</dd>
          <dt className="text-secondary-text">maskPhone</dt>
          <dd>{maskPhone("+233245517788")}</dd>
        </dl>
      </Section>

      <Section title="Type scale">
        <div className="flex flex-col gap-1">
          {(
            [
              ["display-lg", "text-display-lg"],
              ["display", "text-display"],
              ["heading", "text-heading"],
              ["title", "text-title"],
              ["body-lg", "text-body-lg"],
              ["body", "text-body"],
              ["label", "text-label"],
              ["caption", "text-caption"],
            ] as const
          ).map(([name, className]) => (
            <p key={name} className={className}>
              {name} - Buy together. Pay import prices.
            </p>
          ))}
          <p className="type-table-head mt-2">Mono table header</p>
          <p className="font-mono text-body-lg">₵4,250.00 · +233 24 551 7788 · ORD-2038</p>
        </div>
      </Section>

      <Section title="Surfaces">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="h-16 rounded-box bg-hatch" />
          <div className="h-16 rounded-box bg-background-modal" />
          <div className="h-16 rounded-box bg-table-head border border-border-hairline" />
          <div className="h-16 rounded-box bg-surface shadow-modal" />
        </div>
      </Section>
    </main>
  );
}
