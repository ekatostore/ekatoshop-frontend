import { LANDING } from "../content";
import { Container, CtaLink } from "./section";

/** The one dark band: harbour navy in both themes. */
export function ClosingCta() {
  const c = LANDING.closing;
  return (
    <section aria-labelledby="closing-title" className="px-3 pb-[72px] sm:px-5 lg:pb-28">
      <Container className="rounded-[24px] bg-lp-harbour py-14 text-on-solid sm:py-16 lg:px-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[620px]">
            <h2 id="closing-title" className="text-balance font-semibold text-[30px] leading-[36px] tracking-[-0.02em] sm:text-[40px] sm:leading-[46px]">
              {c.title}
            </h2>
            <p className="mt-4 text-pretty text-[18px] text-on-solid/75 leading-[28px]">{c.body}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <CtaLink href={c.primary.href} variant="marigold" track="closing-primary">
              {c.primary.label}
            </CtaLink>
            <CtaLink href={c.secondary.href} variant="on-harbour" track="closing-secondary">
              {c.secondary.label}
            </CtaLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
