import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";

import { MobileBar } from "@/features/shop/components/mobile-bar";
import { ARTICLES, articleBySlug } from "@/features/support/help-content";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const a = articleBySlug((await params).slug);
  if (!a) return { title: "Help" };
  return pageMetadata({ title: a.title, description: a.summary, path: `/support/help/${a.slug}`, type: "article" });
}

/** A help article: plain answer, then where to go next. */
export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const a = articleBySlug((await params).slug);
  if (!a) notFound();
  return (
    <article className="mx-auto max-w-2xl">
      <MobileBar title="Help" backHref="/support" />
      <p className="mb-2 hidden text-caption text-secondary-text lg:block">
        <Link href="/support" className="hover:text-ink">
          Help & support
        </Link>{" "}
        / {a.title}
      </p>
      <div className="eka-rise rounded-card border border-border-card bg-surface p-5 sm:p-7">
        <h1 className="font-bold text-display text-ink lg:text-display-lg">{a.title}</h1>
        <div className="mt-4 flex flex-col gap-3 text-body-lg text-secondary-text leading-7">
          {a.body.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
      </div>
      <nav aria-label="Related" className="eka-rise mt-3 rounded-card border border-border-card bg-surface px-5 pt-4 pb-1.5" style={{ "--i": 2 } as CSSProperties}>
        <h2 className="font-bold text-title text-ink">Next</h2>
        <ul className="mt-1">
          {a.related.map((r) => (
            <li key={r.href} className="border-border-hairline border-t first:border-t-0">
              <Link href={r.href} className="group -mx-2 flex items-center justify-between rounded-box px-2 py-3.5 text-body-lg text-ink hover:bg-background-modal">
                {r.label}
                <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
          <li className="border-border-hairline border-t">
            <Link href="/support/new" className="group -mx-2 flex items-center justify-between rounded-box px-2 py-3.5 text-body-lg text-ink hover:bg-background-modal">
              Still stuck? Message us
              <ArrowRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        </ul>
      </nav>
    </article>
  );
}
