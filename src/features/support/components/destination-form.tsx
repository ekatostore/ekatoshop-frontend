"use client";

import { CheckCircle2, ChevronDown, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { momoProvider, nationalPhone, type MomoProvider } from "@/features/shop/campaign-math";
import { Sheet } from "@/features/shop/components/sheet";
import { cn } from "@/lib/cn";
import { toE164 } from "@/lib/format/phone";

import { acceptStoreCredit, requestRefundDestination } from "../actions";

const NETWORKS: Array<{ key: MomoProvider; label: string; long: string }> = [
  { key: "mtn", label: "MTN", long: "MTN" },
  { key: "vod", label: "Telecel", long: "Telecel" },
  { key: "atl", label: "AT", long: "AirtelTigo" },
];

const input = "h-12 w-full rounded-btn border border-border bg-surface px-3.5 text-input-mobile text-ink outline-none transition-[border-color,box-shadow] focus:border-2 focus:border-accent focus:px-[13px]";

export interface DestinationRefund {
  id: string;
  order: string;
  orderCode: string;
  amount: string;
  ticketId: string | null;
  canTakeCredit: boolean;
}

/**
 * "Where should we send ₵5,400?" (design). Per D8 this is a request to
 * support: they check the name and retry. Per D9 the API may ask for a code
 * sent to the account's phone first.
 */
export function DestinationForm({ refund, defaultName, failure }: { refund: DestinationRefund; defaultName: string; failure: string | null }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState<MomoProvider | null>(null);
  const [name, setName] = useState(defaultName);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<{ id: string; masked: string | null } | null>(null);
  const [code, setCode] = useState("");
  const [done, setDone] = useState<null | { kind: "sent"; ticketId: string | null } | { kind: "credit" }>(null);
  const [creditOpen, setCreditOpen] = useState(false);
  const [pending, start] = useTransition();
  const amount = `₵${Number(refund.amount).toLocaleString("en-GH")}`;
  const detected = momoProvider(phone);
  const chosen = network ?? detected;

  function submit(step?: { challengeId: string; code: string }) {
    const e: Record<string, string> = {};
    const e164 = toE164(phone);
    if (!e164) e.phone = "Enter a Ghana Mobile Money number.";
    if (!chosen) e.network = "Choose the network.";
    if (name.trim().length < 3) e.name = "Enter the name the number is registered to.";
    setErrors(e);
    if (Object.keys(e).length || !e164 || !chosen) return;
    setError(null);
    start(async () => {
      const r = await requestRefundDestination(refund, { phone: e164, provider: chosen, accountName: name, ...(step ? { challengeId: step.challengeId, code: step.code } : {}) });
      if (!r.ok) {
        if (r.error.code === "invalid_code" || r.error.code === "code_expired") return setError(r.error.code === "code_expired" ? "That code has expired. Close this and try again for a new one." : "That code isn’t right. Check the SMS and try again.");
        setChallenge(null);
        return setError(r.error.detail);
      }
      if (r.data.status === "step_up") {
        setCode("");
        return setChallenge({ id: r.data.challengeId, masked: r.data.maskedPhone });
      }
      setChallenge(null);
      setDone({ kind: "sent", ticketId: r.data.ticketId });
      router.refresh();
    });
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <CheckCircle2 className="eka-pop size-14 text-signal-good" aria-hidden />
        <h2 className="mt-2 font-bold text-display text-ink">{done.kind === "sent" ? "Sent to support" : `${amount} added to your credit`}</h2>
        <p className="max-w-sm text-body-lg text-secondary-text">
          {done.kind === "sent"
            ? `We’ll check the name with ${NETWORKS.find((n) => n.key === chosen)?.long ?? "the network"} and retry your refund, usually within an hour. We’ll text you when it’s on its way.`
            : "It’s ready to use on your next group buy."}
        </p>
        <div className="mt-4 flex w-full max-w-sm flex-col gap-2.5">
          {done.kind === "sent" && done.ticketId ? (
            <Link href={`/support/${done.ticketId}`} className="flex h-12 items-center justify-center rounded-btn bg-primary font-bold text-body-lg text-primary-foreground">
              Open the conversation
            </Link>
          ) : null}
          <Link href="/account/refunds" className="flex h-12 items-center justify-center rounded-btn border border-border bg-surface font-bold text-body-lg text-ink">
            Back to refunds
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex flex-col gap-4"
      >
        <div className="eka-rise rounded-card border border-callout-error-border bg-callout-error px-4 py-3.5 text-callout-error-fg">
          <p className="font-bold text-body-lg">Last attempt failed</p>
          <p className="mt-0.5 text-body">{failure ?? "We couldn’t send your refund to the number we had. Give us a Mobile Money number that’s registered, or choose store credit."}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="dest-phone" className="font-medium text-caption text-secondary-text">
            Mobile Money number
          </label>
          <div className="flex gap-2.5">
            <span className="flex h-12 w-[5.5rem] shrink-0 items-center justify-between rounded-btn border border-border bg-surface px-3.5 text-input-mobile text-ink lg:text-body-lg" aria-label="Country code +233, Ghana">
              +233 <ChevronDown className="size-3.5 text-muted" aria-hidden />
            </span>
            <input
              id="dest-phone"
              inputMode="tel"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setNetwork(null);
              }}
              placeholder="55 210 9043"
              aria-invalid={Boolean(errors.phone)}
              className={cn(input, "font-mono tracking-[0.02em]")}
            />
          </div>
          {errors.phone ? <span className="text-caption text-danger">{errors.phone}</span> : null}
        </div>

        <fieldset>
          <legend className="mb-1.5 font-medium text-caption text-secondary-text">Network</legend>
          <div role="radiogroup" className="grid grid-cols-3 gap-2.5">
            {NETWORKS.map((n) => {
              const on = chosen === n.key;
              return (
                <button
                  key={n.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setNetwork(n.key)}
                  className={cn("h-12 rounded-btn border font-semibold text-body-lg transition-all duration-150", on ? "border-2 border-accent bg-accent/5 text-accent" : "border-border bg-surface text-ink hover:bg-background-modal")}
                >
                  {n.label}
                </button>
              );
            })}
          </div>
          {errors.network ? <span className="mt-1 block text-caption text-danger">{errors.network}</span> : null}
          {detected && network && network !== detected ? <span className="mt-1 block text-caption text-callout-warn-fg">That number looks like {NETWORKS.find((n) => n.key === detected)?.long}. Check the network before you confirm.</span> : null}
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">Name on the account</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={Boolean(errors.name)} className={input} />
          {errors.name ? <span className="text-caption text-danger">{errors.name}</span> : null}
        </label>

        <p className="flex gap-2.5 rounded-card border border-callout-info-border bg-callout-info px-4 py-3 text-body text-callout-info-fg">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          The name must match the MoMo registration or the network will reject it again. We never ask for your PIN.
        </p>

        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}

        <button type="submit" disabled={pending} className="mt-1 h-12 rounded-btn bg-primary font-bold text-body-lg text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60">
          {pending && !challenge ? "Sending…" : "Confirm - retry refund"}
        </button>
        {refund.canTakeCredit ? (
          <button type="button" onClick={() => setCreditOpen(true)} className="py-1 font-semibold text-accent text-body-lg">
            Take it as store credit instead
          </button>
        ) : null}
      </form>

      <Sheet
        open={Boolean(challenge)}
        onClose={() => setChallenge(null)}
        title="Enter the code we sent"
        subtitle={`To protect your refund, we sent a code to ${challenge?.masked ? nationalPhone(challenge.masked) : "the phone on your account"}.`}
        footer={
          <button type="button" disabled={pending || code.length < 4} onClick={() => challenge && submit({ challengeId: challenge.id, code })} className="h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground disabled:opacity-50">
            {pending ? "Checking…" : "Confirm"}
          </button>
        }
      >
        <div className="flex flex-col gap-2 pb-3">
          <input autoFocus inputMode="numeric" autoComplete="one-time-code" aria-label="Code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} className={cn(input, "text-center font-mono text-heading tracking-[0.3em]")} />
          {error ? (
            <p role="alert" className="text-body text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </Sheet>

      <Sheet
        open={creditOpen}
        onClose={() => setCreditOpen(false)}
        title={`Take ${amount} as store credit?`}
        subtitle="It goes into your Ekatostore credit straight away, ready for your next group buy."
        footer={
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await acceptStoreCredit(refund.id);
                  if (!r.ok) {
                    setCreditOpen(false);
                    return setError(r.error.code === "already_requeued" ? "This refund is already being retried, so it can’t become credit now." : r.error.detail);
                  }
                  setCreditOpen(false);
                  setDone({ kind: "credit" });
                  router.refresh();
                })
              }
              className="h-12 rounded-btn bg-primary font-bold text-body-lg text-primary-foreground disabled:opacity-60"
            >
              {pending ? "Adding…" : "Take store credit"}
            </button>
            <button type="button" onClick={() => setCreditOpen(false)} className="h-12 rounded-btn border border-border bg-surface font-bold text-body-lg text-ink">
              Keep the refund
            </button>
          </div>
        }
      >
        <span />
      </Sheet>
    </>
  );
}
