import { MessageCircle, Plus } from "lucide-react";
import Link from "next/link";

import type { PublicConfig } from "@/features/auth/public-info";

import { LANDING } from "../content";
import { Container } from "./section";

/**
 * Questions: a sticky heading with a "still have a question?" card on the
 * left, the answers as cards on the right. `<details name>` makes it an
 * exclusive accordion - opening one closes the others - with no script.
 */
export function Faq({ config }: { config: PublicConfig | null }) {
  const f = LANDING.faq;
  const whatsapp = config?.support.whatsapp?.replace(/\D/g, "") || null;
  const minutes = config?.support.replyWithinMinutes ?? null;
  return (
    <section id="questions" aria-labelledby="questions-title" className="scroll-mt-20 py-[72px] lg:py-28">
      <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="questions-title" className="text-balance font-semibold text-[30px] text-lp-ink leading-[36px] tracking-[-0.02em] sm:text-[40px] sm:leading-[46px]">
            {f.title}
          </h2>
          <div className="mt-8 rounded-[20px] bg-lp-harbour p-6 text-on-solid">
            <p className="font-semibold text-[18px] leading-[24px]">Still have a question?</p>
            <p className="mt-2 text-[15px] text-on-solid/70 leading-[22px]">
              A person reads every message{minutes ? `, usually within ${minutes} minutes` : ""}.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              {whatsapp ? (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-lp-marigold-fill px-4 font-semibold text-[14px] text-lp-harbour hover:bg-lp-marigold-fill/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-2 focus-visible:ring-offset-lp-harbour"
                >
                  <MessageCircle className="size-4" aria-hidden /> Chat on WhatsApp
                </a>
              ) : null}
              <Link
                href="/support"
                className="inline-flex h-11 items-center rounded-[10px] border border-on-solid/25 px-4 font-semibold text-[14px] text-on-solid hover:bg-on-solid/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill focus-visible:ring-offset-2 focus-visible:ring-offset-lp-harbour"
              >
                Help and support
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {f.items.map((item, i) => (
            <details
              key={item.q}
              name="faq"
              open={i === 0}
              className="group rounded-[16px] border border-lp-border bg-lp-surface transition-[border-color,box-shadow] open:border-lp-border-strong open:shadow-[0_1px_2px_rgb(11_19_36/0.04),0_16px_40px_-28px_rgb(11_19_36/0.35)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[16px] px-5 py-5 font-semibold text-[17px] text-lp-ink leading-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lp-marigold-fill sm:px-6 [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-lp-raised text-lp-ink transition-[transform,background-color] group-open:rotate-45 group-open:bg-lp-marigold-fill group-open:text-lp-harbour motion-reduce:transition-none">
                  <Plus className="size-4" />
                </span>
              </summary>
              <p className="-mt-1 max-w-[600px] px-5 pb-5 text-[15px] text-lp-muted leading-[24px] sm:px-6">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
