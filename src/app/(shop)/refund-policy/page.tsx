import type { Metadata } from "next";
import { getPublicConfig } from "@/features/auth/public-info";
import { supportHref } from "@/features/auth/flow";
import { rawServerJson } from "@/lib/api/raw-server";
import { refundPolicyDoc } from "@/features/legal/refund";
import { LegalPage } from "@/features/legal/legal-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Refund policy",
  description:
    "When and how Ekatostore refunds you: automatic full refunds if a group doesn’t fill, paid back to the MoMo wallet or card you used.",
  path: "/refund-policy",
});

interface RefundPolicy {
  language: string;
  text: string;
  /** When the refund settings were last saved (ISO). */
  updated_at?: string | null;
  is_translation?: boolean;
  legal_text?: string;
}

/** Loaded, not written yet (the setting is empty), or the request failed - three different messages. */
type Loaded = { state: "ok"; policy: RefundPolicy } | { state: "empty" } | { state: "failed" };

async function loadPolicy(): Promise<Loaded> {
  try {
    const policy = await rawServerJson<RefundPolicy>("customer", "/api/v1/shop/refund-policy/");
    return policy?.text?.trim() ? { state: "ok", policy } : { state: "empty" };
  } catch {
    return { state: "failed" };
  }
}

/**
 * Public refund policy - linked from sign-up's terms checkbox. Served in the
 * buyer's language when a translation is published. The text comes from
 * Ops → Settings → Refunds → Refund policy (`refund.policy_text`).
 */
export default async function RefundPolicyPage() {
  const [loaded, config] = await Promise.all([loadPolicy(), getPublicConfig()]);
  const help = supportHref(config.support, "Hi, I have a question about a refund on Ekatostore.");

  if (loaded.state === "ok") {
    // Same look as /terms and /privacy: the plain text from Ops becomes headed sections.
    const updated = (loaded.policy.updated_at ?? new Date().toISOString()).slice(0, 10);
    return (
      <>
        <LegalPage
          doc={refundPolicyDoc(loaded.policy.text, updated)}
          related={[
            { href: "/terms", label: "Group-buy terms" },
            { href: "/privacy", label: "Privacy policy" },
            { href: "/how-it-works", label: "How it works" },
          ]}
        />
        {loaded.policy.is_translation && loaded.policy.legal_text ? (
          <details className="mx-auto mt-5 w-full max-w-[1040px] rounded-card border border-border-card bg-surface p-5 text-body text-secondary-text">
            <summary className="cursor-pointer font-semibold text-accent">Read the English version (the legal text)</summary>
            <div className="mt-2 whitespace-pre-line leading-6">{loaded.policy.legal_text}</div>
          </details>
        ) : null}
      </>
    );
  }

  return (
    <article className="mx-auto flex max-w-prose flex-col gap-4 rounded-card border border-border-card bg-surface p-5 sm:p-8">
      <h1 className="font-bold text-display text-ink">Refund policy</h1>
      {loaded.state === "empty" ? (
        <p className="text-body-lg text-secondary-text">
          Our full refund policy hasn’t been published yet.{" "}
          {help ? (
            <>
              If you have a question about a refund,{" "}
              <a href={help} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">
                contact support
              </a>
              .
            </>
          ) : null}
        </p>
      ) : (
        <p role="alert" className="text-body-lg text-secondary-text">
          The refund policy didn’t load. Refresh the page to try again.
        </p>
      )}
    </article>
  );
}
