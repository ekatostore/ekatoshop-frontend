import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { forwardRef, type ReactNode } from "react";

import { Wordmark } from "@/features/home/components/logo";
import { cn } from "@/lib/cn";

import { compactCedis } from "../flow";
import type { PublicStats } from "../public-info";

/**
 * The frame every customer auth screen sits in - the landing page's language.
 *
 * ≥ lg  a split: the harbour-navy panel on the left (wordmark, headline, why
 *       it's worth it, live figures, the Shanghai → Tema route), the form in a
 *       card on the warm page ground on the right.
 * < lg  one column: a slim frosted top bar ("← Sign in") on inner screens, or
 *       a compact navy hero on the entry screens, then the form card.
 *
 * Server-safe. `mobileBar.onBack` is for client callers (the reset flow).
 */

export interface AuthHeroContent {
  title: string;
  body: string;
}

export interface MobileBarProps {
  title: string;
  backHref?: string;
  onBack?: () => void;
}

const CARD =
  "rounded-[20px] border border-lp-border bg-lp-surface p-5 shadow-[0_1px_2px_rgb(11_19_36/0.04),0_20px_48px_-28px_rgb(11_19_36/0.28)] sm:p-7";

export function AuthShell({
  hero,
  stats = null,
  mobileBar,
  mobileHero = false,
  title,
  mobileTitle,
  subtitle,
  footer,
  children,
}: {
  hero: AuthHeroContent;
  stats?: PublicStats | null;
  mobileBar?: MobileBarProps;
  /** `true` → the navy hero above the form on phones; a node → a custom top (Password updated). */
  mobileHero?: boolean | ReactNode;
  /** Omit when the form renders its own heading (it changes with state). */
  title?: string;
  /** Heading on phones when it differs; `null` hides the heading block below lg. */
  mobileTitle?: string | null;
  subtitle?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-lp-bg text-lp-ink lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,8fr)]">
      <aside aria-label="About Ekatostore" className="relative isolate hidden overflow-hidden bg-lp-harbour text-on-solid lg:flex">
        <DotGrid />
        <div className="flex w-full flex-col justify-between gap-10 px-12 py-12 xl:px-16">
          <Link href="/" aria-label="Ekatostore home" className="w-fit rounded-md text-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-4 focus-visible:ring-offset-lp-harbour">
            <Wordmark />
          </Link>
          <div className="flex max-w-[30rem] flex-col gap-8">
            <HeroText hero={hero} size="lg" />
            <Figures stats={stats} />
            <OrderJourney />
          </div>
          <p className="max-w-[26rem] text-[13px] text-on-solid/60 leading-[20px]">
            Payments are processed by Paystack. If a group doesn’t fill, your money goes back to the MoMo wallet or card you paid with.
          </p>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        {mobileBar ? <MobileBar {...mobileBar} /> : <BrandBar />}
        {mobileHero === true ? (
          <div className="relative isolate overflow-hidden rounded-b-[24px] bg-lp-harbour px-5 pt-6 pb-7 text-on-solid lg:hidden">
            <DotGrid />
            <div className="mx-auto flex max-w-md flex-col gap-4">
              <HeroText hero={hero} size="sm" />
              <Figures stats={stats} compact />
            </div>
          </div>
        ) : mobileHero ? (
          <div className="lg:hidden">{mobileHero}</div>
        ) : null}

        <main className="flex flex-1 justify-center px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:px-6 lg:items-center lg:px-12 lg:py-16">
          <div className="flex w-full max-w-md flex-col gap-5 lg:max-w-[27rem]">
            <div className={cn(CARD, "eka-rise flex flex-col gap-5")}>
              {title ? (
                <div className={cn(mobileTitle === null && "hidden lg:block")}>
                  <AuthHeading title={title} mobileTitle={mobileTitle ?? undefined} subtitle={subtitle} />
                </div>
              ) : null}
              {children}
            </div>
            {footer ? <div className="text-center text-[15px] text-lp-muted">{footer}</div> : null}
          </div>
        </main>
      </div>
    </div>
  );
}

/** Headline in the hero; `\n` in the title becomes a line break on large screens. */
function HeroText({ hero, size }: { hero: AuthHeroContent; size: "sm" | "lg" }) {
  const lines = hero.title.split("\n");
  return (
    <div className="flex flex-col gap-3">
      <p
        className={cn(
          "text-balance font-semibold text-on-solid",
          size === "lg" ? "text-[40px] leading-[44px] tracking-[-0.025em]" : "text-[24px] leading-[30px] tracking-[-0.02em]",
        )}
      >
        {lines.map((line, i) => (
          <span key={line}>
            {line}
            {i < lines.length - 1 ? size === "lg" ? <br /> : " " : null}
          </span>
        ))}
      </p>
      <p className={cn("text-pretty text-on-solid/70", size === "lg" ? "text-[18px] leading-[28px]" : "text-[15px] leading-[22px]")}>{hero.body}</p>
    </div>
  );
}

/** Live figures as one quiet row, the landing page's proof strip in miniature. Hidden without real data. */
function Figures({ stats, compact = false }: { stats: PublicStats | null; compact?: boolean }) {
  if (!stats) return null;
  const all = [
    { value: String(stats.liveCampaigns), label: stats.liveCampaigns === 1 ? "group buy open" : "group buys open" },
    { value: `${Math.round(stats.targetHitRate * 100)}%`, label: "reached their target" },
    { value: compactCedis(stats.savedByBuyersGhs), label: "saved by buyers" },
  ];
  // Phones show two - three don't fit readably at 320px.
  const shown = compact ? all.slice(0, 2) : all;
  return (
    <dl className={cn("grid divide-x divide-on-solid/15 border-on-solid/15 border-y", compact ? "grid-cols-2" : "grid-cols-3")}>
      {shown.map((f) => (
        <div key={f.label} className="flex flex-col-reverse gap-1 py-4 pr-4 pl-4 first:pl-0">
          <dt className="text-[13px] text-on-solid/65 leading-[18px]">{f.label}</dt>
          <dd className={cn("font-mono font-semibold tabular-nums", compact ? "text-[22px] leading-[26px]" : "text-[26px] leading-[30px]")}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A fine dot grid on the navy, fading out towards the edges. Decorative. */
function DotGrid() {
  return (
    <div
      aria-hidden
      className="-z-10 absolute inset-0 opacity-60 [background-image:radial-gradient(rgb(255_255_255/0.16)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_30%_40%,black_20%,transparent_75%)]"
    />
  );
}

const JOURNEY = [
  { label: "Supplier order placed", note: "When the group fills", state: "done" },
  { label: "At sea", note: "Shanghai to Tema", state: "current" },
  { label: "Cleared at Tema", note: "Duty already in your price", state: "upcoming" },
  { label: "At your door", note: "Tracked in your order", state: "upcoming" },
] as const;

/** How a group buy travels, as a frosted card - the route told as a timeline. */
function OrderJourney() {
  return (
    <figure className="rounded-[18px] border border-on-solid/12 bg-on-solid/[0.06] p-5 backdrop-blur-md [@media(max-height:780px)]:hidden">
      <figcaption className="text-[13px] text-on-solid/65">How your order travels</figcaption>
      <ol className="mt-4 flex flex-col">
        {JOURNEY.map((step, i) => (
          <li key={step.label} className="relative flex gap-3.5 pb-4 last:pb-0">
            {i < JOURNEY.length - 1 ? <span aria-hidden className="absolute top-6 bottom-0 left-[11px] w-px bg-on-solid/15" /> : null}
            <span
              aria-hidden
              className={cn(
                "relative grid size-6 shrink-0 place-items-center rounded-full border",
                step.state === "done" && "border-transparent bg-lp-go/90 text-lp-harbour",
                step.state === "current" && "border-lp-marigold-fill bg-lp-harbour",
                step.state === "upcoming" && "border-on-solid/20 bg-lp-harbour",
              )}
            >
              {step.state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : null}
              {step.state === "current" ? <span className="eka-pulse size-2 rounded-full bg-lp-marigold-fill" /> : null}
            </span>
            <span className="flex min-w-0 flex-col pt-0.5">
              <span className={cn("font-medium text-[15px] leading-[20px]", step.state === "upcoming" ? "text-on-solid/70" : "text-on-solid")}>{step.label}</span>
              <span className="text-[13px] text-on-solid/55 leading-[18px]">{step.note}</span>
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** Phones, entry screens: the brand on a frosted bar. */
function BrandBar() {
  return (
    <header className="sticky top-0 z-10 border-lp-border border-b bg-lp-bg/80 pt-safe backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex h-14 max-w-md items-center px-4 sm:px-6 md:max-w-none">
        <Link href="/" aria-label="Ekatostore home" className="rounded-md text-[15px] text-lp-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill">
          <Wordmark />
        </Link>
      </div>
    </header>
  );
}

function MobileBar({ title, backHref, onBack }: MobileBarProps) {
  const cls =
    "-ml-2 grid size-10 place-items-center rounded-[10px] text-lp-ink transition-colors hover:bg-lp-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill";
  return (
    <header className="sticky top-0 z-10 border-lp-border border-b bg-lp-bg/80 pt-safe backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex h-14 max-w-md items-center gap-1 px-4 sm:px-6 md:max-w-none">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Back" className={cls}>
            <ArrowLeft className="size-5" aria-hidden />
          </button>
        ) : backHref ? (
          <Link href={backHref} aria-label="Back" className={cls}>
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        ) : null}
        <p className="truncate font-semibold text-[17px] text-lp-ink">{title}</p>
      </div>
    </header>
  );
}

/**
 * Screen heading. Focusable (tabIndex −1) so a client form can move focus
 * here when its state changes - "That code didn't work" gets announced.
 */
export const AuthHeading = forwardRef<
  HTMLHeadingElement,
  { title: string; mobileTitle?: string; subtitle?: ReactNode; subtitleTone?: "muted" | "danger" }
>(function AuthHeading({ title, mobileTitle, subtitle, subtitleTone = "muted" }, ref) {
  return (
    <div className="flex flex-col gap-2">
      <h1 ref={ref} tabIndex={-1} className="text-balance font-semibold text-[24px] text-lp-ink leading-[30px] tracking-[-0.02em] outline-none lg:text-[28px] lg:leading-[34px]">
        {mobileTitle && mobileTitle !== title ? (
          <>
            <span className="lg:hidden">{mobileTitle}</span>
            <span className="hidden lg:inline">{title}</span>
          </>
        ) : (
          title
        )}
      </h1>
      {subtitle ? <div className={cn("text-pretty text-[15px] leading-[22px]", subtitleTone === "danger" ? "text-danger" : "text-lp-muted")}>{subtitle}</div> : null}
    </div>
  );
});

/** A thin "or" rule between the primary path and alternatives. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-[13px] text-lp-faint" role="separator" aria-label="or">
      <span className="h-px flex-1 bg-lp-border" />
      or
      <span className="h-px flex-1 bg-lp-border" />
    </div>
  );
}

/** Quiet explainer ("Why verify?") - an inset inside the card, not a card in a card. */
export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[14px] bg-lp-raised px-4 py-3.5">
      <p className="font-semibold text-[15px] text-lp-ink">{title}</p>
      <p className="mt-1 text-[14px] text-lp-muted leading-[20px]">{children}</p>
    </div>
  );
}
