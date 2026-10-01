"use client";

import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { changeOrderAddress } from "@/features/account/account-actions";
import { payOrder, submitMomoOtp } from "@/features/checkout/actions";
import { nextScreen, type PaymentResponse } from "@/features/checkout/checkout-flow";
import { loadPaystack, usePaymentPoll, type PaystackPopInstance } from "@/features/checkout/paystack";
import { clock, momoProvider, nationalPhone } from "@/features/shop/campaign-math";
import { toE164 } from "@/lib/format/phone";
import { Sheet } from "@/features/shop/components/sheet";
import { cn } from "@/lib/cn";

import { addressChangedMessage, readFeeDifference, type FeeDifference } from "../order-view";
import { CancelSheet, type CancelFacts } from "./cancel-sheet";

export function CancelOrderButton({ facts, className }: { facts: CancelFacts; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("inline-flex h-11 items-center justify-center rounded-btn border border-danger/30 bg-surface px-4 font-bold text-body text-danger transition-colors hover:bg-danger/5", className)}>
        Cancel pre-order
      </button>
      <CancelSheet facts={facts} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export interface AddressChoice {
  id: string;
  title: string;
  sub: string;
  fee: number | null;
}

const ghsN = (n: number) => `₵${n.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
const primary = "h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-50";

/**
 * "Change before dispatch" (A11). Cheaper → the difference goes to credit.
 * Pricier → paid from credit when it covers it; otherwise the backend holds the
 * change for 30 minutes and the buyer pays the rest here by MoMo or card.
 */
export function ChangeAddressButton({ orderId, addresses, currentFee, label, className, defaultPhone = "", credit = 0 }: { orderId: string; addresses: AddressChoice[]; currentFee: number | null; label: string; className?: string; defaultPhone?: string; credit?: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [useCredit, setUseCredit] = useState(true);
  const [owed, setOwed] = useState<FeeDifference | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const choice = addresses.find((a) => a.id === picked);
  const diff = choice && choice.fee !== null && currentFee !== null ? choice.fee - currentFee : 0;

  function reset() {
    setOwed(null);
    setError(null);
  }
  function close() {
    setOpen(false);
    reset();
  }
  function done(message: string) {
    toast.success(message);
    close();
    router.refresh();
  }

  function submit() {
    if (!picked) return;
    start(async () => {
      setError(null);
      const r = await changeOrderAddress(orderId, picked, useCredit);
      if (r.ok) return done(addressChangedMessage(r.data));
      if (r.error.code === "fee_difference") return setOwed(readFeeDifference(r.error.body));
      setError(r.error.code === "already_dispatched" ? "Your order has already left for delivery, so the address can’t change now. Contact support and we’ll help." : r.error.detail);
    });
  }

  const title = owed ? "Pay the delivery difference" : "Deliver somewhere else";
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn("inline-flex h-11 w-full items-center justify-center rounded-btn border border-border bg-surface font-bold text-body text-ink transition-colors hover:bg-background-modal", className)}>
        {label}
      </button>
      <Sheet
        open={open}
        onClose={close}
        title={title}
        subtitle={owed ? `Delivery to ${choice?.title ?? "the new address"} costs ${ghsN(owed.amount)} more. The address changes once this is paid.` : "You can change the address until your order leaves our Accra warehouse."}
        footer={
          !owed && addresses.length ? (
            <button type="button" disabled={!picked || pending} onClick={submit} className={primary}>
              {pending ? "Checking…" : diff > 0 ? "Continue" : "Deliver here"}
            </button>
          ) : null
        }
      >
        {owed ? (
          <PayDifference
            orderId={orderId}
            owed={owed}
            defaultPhone={defaultPhone}
            onPaid={() => done(`Address changed. ${ghsN(owed.amountDue)} paid.`)}
            onExpired={() => {
              setOwed(null);
              setError("The 30-minute hold on that change ran out, so nothing changed. Pick the address again to restart.");
            }}
          />
        ) : (
          <div className="flex flex-col gap-2 pb-3" role="radiogroup" aria-label="Saved addresses">
            {addresses.length ? (
              addresses.map((a) => (
                <button key={a.id} type="button" role="radio" aria-checked={picked === a.id} onClick={() => setPicked(a.id)} className={cn("flex items-start gap-3 rounded-card border px-4 py-3 text-left transition-colors", picked === a.id ? "border-2 border-accent bg-accent/5" : "border-border-card")}>
                  <span aria-hidden className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", picked === a.id ? "border-accent bg-accent" : "border-border")}>
                    {picked === a.id ? <Check className="eka-pop size-3 text-on-solid" strokeWidth={3} /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-body text-ink">{a.title}</span>
                    <span className="block text-caption text-secondary-text">{a.sub}{a.fee !== null ? ` · ₵${a.fee} delivery` : ""}</span>
                  </span>
                </button>
              ))
            ) : (
              <p className="text-body text-secondary-text">You have no other saved addresses.</p>
            )}
            {diff > 0 ? (
              <div className="flex flex-col gap-2 rounded-card bg-callout-warn px-4 py-3 text-body text-callout-warn-fg">
                <p>Delivery there costs {ghsN(diff)} more. {credit > 0 && useCredit ? "We use your credit first; " : ""}you can pay {credit > 0 && useCredit ? "any rest" : "it"} by MoMo or card on the next step.</p>
                {credit > 0 ? (
                  <label className="flex items-center justify-between gap-3 font-semibold">
                    <span>Use my {ghsN(credit)} credit</span>
                    <input type="checkbox" role="switch" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} className="size-5 accent-[var(--color-primary)]" />
                  </label>
                ) : null}
              </div>
            ) : null}
            {diff < 0 ? <p className="rounded-card bg-callout-success px-4 py-3 text-body text-callout-success-fg">Delivery there is {ghsN(Math.abs(diff))} cheaper - the difference goes to your credit.</p> : null}
            {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
            <Link href="/account/addresses/new" className="py-2 text-center font-semibold text-accent text-body">+ Add a new address</Link>
          </div>
        )}
      </Sheet>
    </>
  );
}

/** Paying a held address change: MoMo prompt / code, or the card popup; then poll until paid. */
function PayDifference({ orderId, owed, defaultPhone, onPaid, onExpired }: { orderId: string; owed: FeeDifference; defaultPhone: string; onPaid: () => void; onExpired: () => void }) {
  const offers = owed.payWith.filter((m): m is "momo" | "card" => m === "momo" || m === "card");
  const [method, setMethod] = useState<"momo" | "card">(offers[0] ?? "momo");
  const [phone, setPhone] = useState(defaultPhone ? nationalPhone(defaultPhone) : "");
  const [payment, setPayment] = useState<PaymentResponse | null>(null);
  const [otpMode, setOtpMode] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [left, setLeft] = useState(() => (owed.expiresAt ? Date.parse(owed.expiresAt) - Date.now() : null));

  useEffect(() => {
    if (!owed.expiresAt) return;
    const t = window.setInterval(() => setLeft(Date.parse(owed.expiresAt as string) - Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [owed.expiresAt]);
  useEffect(() => {
    if (left !== null && left <= 0 && !payment) onExpired();
  }, [left, payment, onExpired]);

  usePaymentPoll(payment?.reference, Boolean(payment) && !otpMode, onPaid, (reason) => {
    setPayment(null);
    setError(reason ?? "The payment didn’t go through, so the address hasn’t changed. Try again.");
  });

  function pay() {
    setError(null);
    const e164 = method === "momo" ? toE164(phone) : null;
    const provider = method === "momo" ? momoProvider(phone) : null;
    if (method === "momo" && (!e164 || !provider)) return setError("Enter an MTN, Telecel or AirtelTigo number.");
    start(async () => {
      const r = await payOrder(orderId, { purpose: "delivery", method, ...(method === "momo" ? { phone: e164 as string, provider: provider as "mtn" | "vod" | "atl" } : {}) });
      if (!r.ok) {
        if (r.error.code === "no_pending_change") return onExpired();
        return setError(r.error.detail);
      }
      const next = nextScreen(r.data, method);
      if (next === "done") return onPaid();
      if (next === "failed") return setError(r.data.display_text ?? "The payment didn’t go through. Try again.");
      if (next === "popup" && r.data.access_code) {
        try {
          await loadPaystack();
          const Pop = window.PaystackPop as new () => PaystackPopInstance;
          const data = r.data;
          new Pop().resumeTransaction(r.data.access_code, {
            onSuccess: () => setPayment(data),
            onCancel: () => setError("Payment cancelled - the address hasn’t changed."),
            onError: () => setError("Paystack couldn’t open. Try again in a moment."),
          });
        } catch {
          setError("We couldn’t open the card window. Check your connection and try again.");
        }
        return;
      }
      setOtpMode(next === "otp");
      setPayment(r.data);
    });
  }

  if (payment) {
    return (
      <div className="flex flex-col items-center gap-3 pb-6 text-center">
        {otpMode ? (
          <form
            className="flex w-full flex-col gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!payment.reference || otp.length < 4) return;
              start(async () => {
                const r = await submitMomoOtp(payment.reference as string, otp);
                if (!r.ok) return setError(r.error.detail);
                if (nextScreen(r.data, "momo") === "done") onPaid();
                else setOtpMode(false);
              });
            }}
          >
            <p className="text-body text-secondary-text">{payment.display_text ?? `Enter the code your network sent to ${phone}.`}</p>
            <input autoFocus inputMode="numeric" autoComplete="one-time-code" aria-label="One-time code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))} className="h-12 rounded-btn border border-border bg-surface text-center font-mono text-heading tracking-[0.3em] outline-none focus:border-accent" />
            <button type="submit" disabled={pending || otp.length < 4} className={primary}>Confirm</button>
          </form>
        ) : (
          <>
            <Loader2 className="my-3 size-10 animate-spin text-accent" aria-hidden />
            <p className="font-semibold text-body-lg text-ink">{method === "momo" ? `Approve ${ghsN(owed.amountDue)} on ${phone}` : "Confirming your card payment…"}</p>
            <p className="text-body text-secondary-text">{method === "momo" ? "Enter your MoMo PIN on the prompt. The address switches as soon as it’s paid." : "This takes a few seconds."}</p>
          </>
        )}
        {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 pb-4">
      <dl className="flex flex-col gap-1.5 rounded-box bg-table-head px-4 py-3 text-body">
        <div className="flex justify-between"><dt className="text-secondary-text">Delivery difference</dt><dd className="font-mono text-ink">{ghsN(owed.amount)}</dd></div>
        {owed.walletApplied > 0 ? <div className="flex justify-between"><dt className="text-secondary-text">From your credit</dt><dd className="font-mono text-signal-good">−{ghsN(owed.walletApplied)}</dd></div> : null}
        <div className="flex justify-between border-border-hairline border-t pt-1.5"><dt className="font-bold text-ink">To pay</dt><dd className="font-bold font-mono text-ink">{ghsN(owed.amountDue)}</dd></div>
      </dl>
      {left !== null && left > 0 ? (
        <p className="text-center font-mono text-caption text-callout-warn-fg" aria-live="off">We’re holding this change for {clock(left).replace(/^00:/, "")}</p>
      ) : null}
      {offers.length > 1 ? (
        <div role="radiogroup" aria-label="Pay with" className="grid grid-cols-2 gap-2">
          {offers.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)} className={cn("h-11 rounded-btn border font-semibold text-body transition-colors", method === m ? "border-2 border-ink text-ink" : "border-border text-secondary-text")}>
              {m === "momo" ? "Mobile Money" : "Card"}
            </button>
          ))}
        </div>
      ) : null}
      {method === "momo" ? (
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-caption text-secondary-text">MoMo number to charge</span>
          <input inputMode="tel" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 rounded-btn border border-border bg-surface px-3.5 font-mono text-input-mobile text-ink outline-none focus:border-accent" />
        </label>
      ) : null}
      {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
      <button type="button" disabled={pending} onClick={pay} className={primary}>{pending ? "Starting payment…" : `Pay ${ghsN(owed.amountDue)}`}</button>
    </div>
  );
}
