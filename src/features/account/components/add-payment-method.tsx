"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui";
import { loadPaystack, usePaymentPoll, type PaystackPopInstance } from "@/features/checkout/paystack";
import { MOMO_PROVIDERS, momoProvider, nationalPhone, type MomoProvider } from "@/features/shop/campaign-math";
import { Sheet } from "@/features/shop/components/sheet";
import { cn } from "@/lib/cn";
import { toE164 } from "@/lib/format/phone";

import { addCardMethod, addMomoMethod, refreshPaymentMethods, verifyMethodOtp, type Verification } from "../account-actions";
import { InfoNote } from "./ui";

type Choice = MomoProvider | "card";
/* Every field here is a number (MoMo number, one-time code), so mono is right. */
const input = "h-12 w-full rounded-btn border border-border bg-surface px-3.5 font-mono text-input-mobile text-ink outline-none transition-[border-color,box-shadow] hover:border-muted focus:border-accent focus:ring-2 focus:ring-accent/25";

/**
 * Add payment method (design). MoMo numbers are proven with a ₵1 prompt that's
 * refunded straight away (D7); cards are saved through Paystack's popup with
 * the same ₵1 check. Bank transfer isn't a saved method.
 */
const VERIFY = "/api/v1/shop/payment-methods/verifications/";
const succeeded = (v: Verification) => v.status === "success" || v.status === "succeeded" || v.status === "verified";
const failedV = (v: Verification) => v.status === "failed" || v.status === "abandoned" || v.status === "expired";

export function AddPaymentMethod({ saved, defaultPhone }: { saved: Partial<Record<MomoProvider, string>>; defaultPhone: string }) {
  const router = useRouter();
  const [choice, setChoice] = useState<Choice>(momoProvider(defaultPhone) ?? "mtn");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Verification | null>(null);
  /** Card: waiting for the backend to save it after Paystack's popup. */
  const [savingCard, setSavingCard] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpMode, setOtpMode] = useState(false);
  const [done, setDone] = useState<null | "momo" | "card">(null);
  const [pending, start] = useTransition();
  const isMomo = choice !== "card";

  usePaymentPoll(
    step?.reference,
    Boolean(step) && !done,
    () => finish(savingCard ? "card" : "momo"),
    (reason) => {
      setStep(null);
      setSavingCard(false);
      setError(reason ?? (savingCard ? "Your card couldn’t be saved. Nothing was kept - try again." : "The ₵1 prompt wasn’t approved, so the number wasn’t saved. Try again."));
    },
    VERIFY,
  );

  function finish(kind: "momo" | "card") {
    setStep(null);
    setSavingCard(false);
    setDone(kind);
    void refreshPaymentMethods();
  }

  function confirmNumber() {
    setError(null);
    const e164 = toE164(phone);
    if (!e164) return setError("Enter a valid Ghana MoMo number.");
    const detected = momoProvider(phone);
    if (detected && detected !== choice) return setError(`That looks like a ${MOMO_PROVIDERS[detected]} number - pick ${MOMO_PROVIDERS[detected]} above, or check the number.`);
    start(async () => {
      const r = await addMomoMethod({ phone: e164, provider: choice as MomoProvider });
      if (!r.ok) return setError(r.error.code === "already_saved" ? "That number is already saved." : r.error.detail);
      if (succeeded(r.data)) return finish("momo");
      if (failedV(r.data)) return setError(r.data.display_text ?? "The prompt couldn’t be sent. Try again.");
      setOtpMode(r.data.charge_status === "send_otp");
      setStep(r.data);
    });
  }

  function addCard() {
    setError(null);
    start(async () => {
      const r = await addCardMethod();
      if (!r.ok) return setError(r.error.detail);
      try {
        await loadPaystack();
        const Pop = window.PaystackPop as new () => PaystackPopInstance;
        const reference = r.data.reference;
        new Pop().resumeTransaction(r.data.access_code, {
          // The card is saved by the webhook - wait for the backend to confirm before saying so.
          onSuccess: () => {
            if (!reference) return finish("card");
            setSavingCard(true);
            setOtpMode(false);
            setStep({ reference });
          },
          onCancel: () => setError("Card not added - nothing was charged."),
          onError: () => setError("Paystack couldn’t open. Try again in a moment."),
        });
      } catch {
        setError("We couldn’t open the card window. Check your connection and try again.");
      }
    });
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center">
        <span className="eka-pop grid size-16 place-items-center rounded-full bg-callout-success text-signal-good"><Check className="size-8" strokeWidth={2.5} aria-hidden /></span>
        <h1 className="mt-2 font-bold text-heading text-ink">{done === "momo" ? "Number confirmed" : "Card saved"}</h1>
        <p className="text-body text-secondary-text">{done === "momo" ? `${MOMO_PROVIDERS[choice as MomoProvider]} · ${nationalPhone(phone)} is ready for checkout.` : "You can pick it at checkout."} Your ₵1 check is on its way back.</p>
        <button type="button" onClick={() => { router.push("/account/payments"); router.refresh(); }} className="mt-4 h-12 w-full max-w-xs rounded-btn bg-primary font-bold text-body-lg text-primary-foreground">Done</button>
      </div>
    );
  }

  const options: Array<{ key: Choice; title: string; sub?: string }> = [
    ...(Object.keys(MOMO_PROVIDERS) as MomoProvider[]).map((k) => ({ key: k as Choice, title: MOMO_PROVIDERS[k], sub: saved[k] ? `${nationalPhone(saved[k] as string)} · saved` : undefined })),
    { key: "card", title: "Card · Visa / Mastercard" },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Method" className="flex flex-col gap-2.5">
        {options.map((o) => {
          const on = choice === o.key;
          return (
            <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => setChoice(o.key)} className={cn("flex items-center gap-4 rounded-box border bg-surface px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface", on ? "border-ink bg-background-modal shadow-[inset_0_0_0_1px_var(--c-ink)]" : "border-border-card hover:bg-background-modal")}>
              <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors", on ? "border-ink" : "border-border")}>
                {on ? <span className="eka-pop size-3 rounded-full bg-ink" /> : null}
              </span>
              <span>
                <span className="block font-semibold text-body-lg text-ink">{o.title}</span>
                {o.sub ? <span className="block font-mono text-caption text-secondary-text">{o.sub}</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      {isMomo ? (
        <>
          <label className="mt-1 flex flex-col gap-1.5">
            <span className="font-medium text-caption text-secondary-text">MoMo number</span>
            <input className={input} inputMode="tel" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="024 887 1120" />
          </label>
          <InfoNote>We send a ₵1 prompt to confirm the number is yours. It is refunded straight away.</InfoNote>
        </>
      ) : (
        <InfoNote>We open Paystack to save your card with a ₵1 check. It is refunded straight away, and your card number never touches our servers.</InfoNote>
      )}
      {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
      <Button type="button" size="mobile" block loading={pending} onClick={isMomo ? confirmNumber : addCard} className="mt-1 font-bold text-body-lg">
        {pending ? "Starting…" : isMomo ? "Confirm number" : "Add card"}
      </Button>
      <Link href="/account/payments" className="py-2 text-center font-semibold text-body text-secondary-text">Cancel</Link>

      <Sheet
        open={Boolean(step)}
        onClose={() => setStep(null)}
        title={savingCard ? "Saving your card" : otpMode ? "Enter the code from your network" : "Approve the ₵1 prompt"}
        subtitle={savingCard ? "Paystack approved the ₵1 check - confirming with our side. It comes straight back." : otpMode ? (step?.display_text ?? `Your network sent a code to ${nationalPhone(phone)}.`) : `Check ${nationalPhone(phone)} and enter your MoMo PIN. The ₵1 comes straight back.`}
      >
        <div className="flex flex-col items-center gap-3 pb-6">
          {otpMode ? (
            <form
              className="flex w-full flex-col gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!step?.reference || otp.length < 4) return;
                start(async () => {
                  const r = await verifyMethodOtp(step.reference, otp);
                  if (!r.ok) return setError(r.error.detail);
                  if (succeeded(r.data)) finish("momo");
                  else setOtpMode(false); // approved code → now waiting on the prompt / poll
                });
              }}
            >
              <input autoFocus inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))} aria-label="One-time code" className={cn(input, "text-center text-heading tracking-[0.3em]")} />
              <Button type="submit" size="mobile" block loading={pending} disabled={otp.length < 4} className="font-bold text-body-lg">Confirm</Button>
            </form>
          ) : (
            <span aria-hidden className="eka-spin my-4 block size-14 rounded-full border-4 border-accent/15 border-t-accent" />
          )}
          {error ? <p role="alert" className="text-center text-body text-danger">{error}</p> : null}
          <button type="button" onClick={() => setStep(null)} className="font-semibold text-body text-secondary-text">Cancel</button>
        </div>
      </Sheet>
    </div>
  );
}
