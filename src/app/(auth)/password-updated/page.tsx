import { Check } from "lucide-react";

import { AuthShell } from "@/features/auth/components/auth-shell";
import { LocalTime, PasswordUpdatedActions, SignedInDevices } from "@/features/auth/components/password-updated";
import { otherDevices } from "@/features/auth/devices";
import { heroCopy, supportHref } from "@/features/auth/flow";
import { getPublicConfig, getPublicStats } from "@/features/auth/public-info";
import { firstParam, safeNext } from "@/features/auth/redirect";
import type { ApiSession } from "@/features/staff-account/types";
import { rawServerJson } from "@/lib/api/raw-server";

export const metadata = { title: "Password updated" };
export const dynamic = "force-dynamic";

interface OrdersSummary {
  open_commitments: number;
  funds_held_ghs: string | number;
  refund_pending_ghs: string | number;
}

const cedis = (v: string | number) => `₵ ${Number(v).toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;

async function sessions(): Promise<ApiSession[]> {
  try {
    const data = await rawServerJson<ApiSession[] | { results: ApiSession[] }>("customer", "/api/v1/auth/customer/sessions/");
    return Array.isArray(data) ? data : data.results;
  } catch {
    return [];
  }
}

/** Proposed (gap C12) - the card is left out until it exists. */
async function ordersSummary(): Promise<OrdersSummary | null> {
  try {
    return await rawServerJson<OrdersSummary>("customer", "/api/v1/shop/me/summary/");
  } catch {
    return null;
  }
}

/**
 * After a reset (designs: password updated - mobile + desktop). The buyer is
 * already signed in (the reset returned a session), and every other device
 * was signed out - the mobile design's model, used on both sizes.
 * Protected by the route gate; `revoked` / `at` only drive wording.
 */
export default async function PasswordUpdatedPage({
  searchParams,
}: {
  searchParams: Promise<{ revoked?: string | string[]; at?: string | string[]; next?: string | string[] }>;
}) {
  const params = await searchParams;
  const revokedRaw = Number.parseInt(firstParam(params.revoked) ?? "0", 10);
  const revoked = Number.isFinite(revokedRaw) && revokedRaw > 0 ? Math.min(revokedRaw, 99) : 0;
  const atRaw = firstParam(params.at) ?? "";
  const at = Number.isFinite(Date.parse(atRaw)) ? atRaw : new Date().toISOString();
  const target = safeNext(params.next);
  const [stats, config, list, summary] = await Promise.all([getPublicStats(), getPublicConfig(), sessions(), ordersSummary()]);
  const help = supportHref(config.support, "Hi, my Ekatostore password was changed and it wasn’t me.");

  const lead =
    revoked > 0 ? `${otherDevices(revoked)} ${revoked === 1 ? "was" : "were"} signed out for safety.` : "You’re signed in on this device.";

  return (
    <AuthShell
      hero={heroCopy("updated", config.refundSlaDays)}
      stats={stats}
      title="Password updated"
      mobileTitle={null}
      subtitle={lead}
      mobileHero={
        <div className="bg-nav px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-7 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-signal-good text-on-solid">
            <Check className="size-7" strokeWidth={3} aria-hidden />
          </span>
          <h1 className="mt-4 font-bold text-display lg:text-[1.375rem] text-on-solid leading-7">Password updated</h1>
          <p className="mx-auto mt-1.5 max-w-xs text-body-lg text-nav-fg">
            You’re signed in on this device.{revoked > 0 ? ` ${otherDevices(revoked)} ${revoked === 1 ? "was" : "were"} signed out.` : ""}
          </p>
        </div>
      }
    >
      <div role="status" className="flex items-start gap-3 rounded-card border border-callout-success-border bg-callout-success px-4 py-3.5 text-body text-callout-success-fg">
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-signal-good text-on-solid">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
        <p>
          Changed <LocalTime iso={at} />. If this wasn’t you,{" "}
          {help ? (
            <a href={help} target="_blank" rel="noopener noreferrer" className="font-semibold underline">contact support immediately</a>
          ) : (
            "contact support immediately"
          )}
          .
        </p>
      </div>

      {summary ? (
        <section aria-labelledby="orders-heading" className="rounded-card border border-border-card bg-surface px-4 py-3.5 sm:px-5">
          <h2 id="orders-heading" className="font-semibold text-body-lg text-ink">Nothing changed about your orders</h2>
          <dl className="mt-1.5">
            {[
              { label: "Open commitments", value: String(summary.open_commitments), tone: "text-ink" },
              { label: "Funds held", value: cedis(summary.funds_held_ghs), tone: "text-ink" },
              { label: "Refund pending", value: cedis(summary.refund_pending_ghs), tone: Number(summary.refund_pending_ghs) > 0 ? "text-danger" : "text-ink" },
            ].map((r) => (
              <div key={r.label} className="flex items-center justify-between border-border-hairline border-b py-2.5 last:border-0">
                <dt className="text-body text-secondary-text">{r.label}</dt>
                <dd className={`font-mono font-semibold text-body-lg tabular-nums ${r.tone}`}>{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <SignedInDevices sessions={list} revoked={revoked} />
      <PasswordUpdatedActions continueHref={target === "/" ? "/orders" : target} />
    </AuthShell>
  );
}
