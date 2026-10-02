import type { ShopCampaign } from "@/features/shop/types";

import { LANDING } from "../content";
import { HeroTicket } from "./hero-ticket";
import { RouteLine } from "./route-line";
import { Container, CtaLink } from "./section";

export function Hero({ featured, serverNow }: { featured: ShopCampaign | null; serverNow: string }) {
  const h = LANDING.hero;
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <Container className="relative grid items-center gap-12 pt-10 pb-[72px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16 lg:pt-20 lg:pb-28">
        {/* Side-by-side hero only. The labels sit in the empty padding above the
            card and below the text, so nothing can cover them. */}
        <RouteLine className="-z-10 hidden lg:block" fromClass="top-6 right-8" toClass="bottom-9 left-8" />
        <div className="max-w-[600px]">
          <h1 id="hero-title" className="text-balance font-semibold text-[40px] text-lp-ink leading-[44px] tracking-[-0.025em] sm:text-[56px] sm:leading-[60px] lg:text-[64px] lg:leading-[68px]">
            {h.title}
          </h1>
          <p className="mt-6 max-w-[540px] text-pretty text-[18px] text-lp-muted leading-[28px] sm:text-[20px] sm:leading-[30px]">{h.lead}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <CtaLink href={h.primary.href} track="hero-primary">{h.primary.label}</CtaLink>
            <CtaLink href={h.secondary.href} variant="secondary" track="hero-secondary">
              {h.secondary.label}
            </CtaLink>
          </div>
          <p className="mt-6 max-w-[480px] text-[14px] text-lp-faint leading-[20px]">{h.payments}</p>
        </div>
        <div className="mx-auto w-full max-w-[460px] lg:mr-0">
          <HeroTicket campaign={featured} serverNow={serverNow} />
        </div>
      </Container>
    </section>
  );
}
