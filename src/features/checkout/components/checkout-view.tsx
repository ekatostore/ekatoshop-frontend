"use client";

import { Check, Copy, Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { toE164 } from "@/lib/format/phone";
import { currentBand, deliveryFee, deliveryLabel, ghs, momoProvider, MOMO_PROVIDERS, nationalPhone, split, tierBands, type MomoProvider, dayMonth } from "@/features/shop/campaign-math";
import { ProductImage, ProgressTicks, useServerNow } from "@/features/shop/components/campaign-ui";
import type { ShopCampaign } from "@/features/shop/types";
import { StepUpDialog } from "./step-up-dialog";

import { payOrder, placeOrder, quoteCheckout, saveAddress, submitMomoOtp, type Destination, type PayMethod } from "../actions";
import { nextScreen, readConflict, type PaymentResponse, type Quote } from "../checkout-flow";
import { checkoutKey, clearCheckoutKey } from "../idempotency";
import { loadPaystack, usePaymentPoll, type PaystackPopInstance } from "../paystack";
import { rememberOrder } from "../storage";
import { GHANA_REGIONS } from "../types";

type Method = MomoProvider | "card" | "transfer" | `saved:${string}` | `wallet:${string}`;
type PaymentStep = PaymentResponse;

interface Address {
  line1: string;
  city: string;
  region: string;
}

interface Props {
  campaign: ShopCampaign;
  qty: number;
  me: { full_name: string; phone: string };
  address: (Address & { id: string }) | null;
  savedCards: Array<{ id: string; brand: string; last4: string; exp_month: number | string; exp_year: number | string }>;
  refundSlaDays: number;
  serverNow: string;
  initialQuote: Quote | null;
  transferEnabled: boolean;
  /** Verified MoMo wallets (A8). */
  savedWallets?: Array<{ id: string; provider: MomoProvider | null; masked: string; is_default: boolean }>;
  /** Wallet credit (refunds, referrals) the buyer can spend. */
  walletBalance: number;
  /** Quick join: press Pay once on arrival (the MoMo PIN is the buyer's confirmation). */
  autoPay?: boolean;
}

/* ───────── Small pieces ───────── */

function Card({ children, className, title, step }: { children: ReactNode; className?: string; title?: string; step?: number }) {
  return (
    <section className={cn("rounded-card border border-border-card bg-surface p-4 lg:p-5", className)}>
      {title ? (
        <h2 className="mb-3 flex items-center gap-2.5 font-bold text-body-lg text-ink">
          {step ? <span className="hidden size-6 place-items-center rounded-full bg-primary font-bold text-caption text-primary-foreground lg:grid">{step}</span> : null}
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="font-medium text-caption text-secondary-text">{label}</span>
      {children}
    </label>
  );
}
const input = "h-12 w-full rounded-btn border border-border bg-surface px-3.5 text-input-mobile text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 lg:h-11 lg:text-body";

function MethodOption({ on, onSelect, title, detail }: { on: boolean; onSelect: () => void; title: string; detail?: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onSelect} className={cn("flex w-full items-center gap-3 rounded-card border px-4 py-3.5 text-left transition-colors", on ? "border-2 border-accent bg-accent/5" : "border-border-card bg-surface hover:bg-background-modal")}>
      <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border-2 transition-colors", on ? "border-accent bg-accent" : "rounded-full border-border")}>
        {on ? <Check className="eka-pop size-3 text-on-solid" strokeWidth={3} /> : null}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-body text-ink">{title}</span>
        {detail ? <span className="block font-mono text-caption text-secondary-text">{detail}</span> : null}
      </span>
    </button>
  );
}

function useCountdown(expiresAt: string | null | undefined, fallbackMs: number) {
  const end = useRef(expiresAt ? Date.parse(expiresAt) : Date.now() + fallbackMs);
  useEffect(() => {
    end.current = expiresAt ? Date.parse(expiresAt) : Date.now() + fallbackMs;
  }, [expiresAt, fallbackMs]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return end.current - now;
}

const mmss = (ms: number) => {
  const s = split(Math.max(0, ms));
  return s.hours > 0 ? `${s.hours}:${String(s.minutes).padStart(2, "0")}:${String(s.seconds).padStart(2, "0")}` : `${s.minutes}:${String(s.seconds).padStart(2, "0")}`;
};

function Overlay({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-nav/95 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={label}>
      <div aria-hidden className="eka-hatch absolute inset-0 opacity-40" />
      <div className="eka-dialog relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-[18px] bg-surface p-6 text-center shadow-modal">{children}</div>
    </div>
  );
}

function Facts({ rows }: { rows: Array<[string, ReactNode, string?]> }) {
  return (
    <dl className="mt-4 flex flex-col gap-1.5 rounded-box bg-table-head px-4 py-3 text-left text-body">
      {rows.map(([k, v, cls]) => (
        <div key={k} className="flex justify-between gap-3">
          <dt className="text-secondary-text">{k}</dt>
          <dd className={cn("truncate font-semibold text-ink", cls)}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ───────── MoMo prompt / OTP / card confirm ───────── */

function ChargeDialog({
  kind,
  step,
  phone,
  amount,
  campaignLine,
  tierLine,
  onPaid,
  onClose,
  onResend,
  resending,
}: {
  kind: "momo" | "card";
  step: PaymentStep;
  phone: string;
  amount: number;
  campaignLine: string;
  tierLine: string;
  onPaid: () => void;
  onClose: () => void;
  onResend: () => void;
  resending: boolean;
}) {
  const initial = (step.charge_status ?? "").toLowerCase() === "send_otp" ? "otp" : "waiting";
  const [state, setState] = useState<"waiting" | "otp" | "failed" | "expired">(initial);
  const [reason, setReason] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [submitting, startSubmit] = useTransition();
  useEffect(() => {
    setState((step.charge_status ?? "").toLowerCase() === "send_otp" ? "otp" : "waiting");
    setReason(null);
  }, [step]);
  const left = useCountdown(step.expires_at, 180_000);
  useEffect(() => {
    if (kind === "momo" && left < -30_000 && state === "waiting") setState("expired");
  }, [left, state, kind]);
  usePaymentPoll(step.reference, state !== "failed", onPaid, (r) => {
    setReason(r);
    setState("failed");
  });

  const title =
    state === "otp" ? "Enter the code from your network" : state === "failed" ? "Payment didn’t go through" : state === "expired" ? "The prompt expired" : kind === "card" ? "Confirming your card payment" : "Approve on your phone";

  return (
    <Overlay label={title}>
      {state === "failed" || state === "expired" ? (
        <span aria-hidden className="eka-pop mx-auto grid size-14 place-items-center rounded-full bg-callout-warn font-bold text-callout-warn-fg text-heading">!</span>
      ) : (
        <span aria-hidden className="eka-spin mx-auto block size-14 rounded-full border-4 border-accent/15 border-t-accent" />
      )}
      <h2 className="mt-4 font-bold text-display lg:text-[1.25rem] lg:leading-[inherit] text-ink" aria-live="polite">{title}</h2>
      <p className="mt-1.5 text-body text-secondary-text">
        {state === "otp" ? (
          step.display_text || `Your network sent a one-time code to ${phone}. Enter it to authorise ${ghs(amount)}.`
        ) : state === "failed" ? (
          reason || "Nothing was charged. Check your balance or try another method."
        ) : state === "expired" ? (
          "Nothing was charged. Send a new prompt and approve it within a few minutes."
        ) : kind === "card" ? (
          "This usually takes a few seconds."
        ) : (
          step.display_text || (
            <>
              We sent a payment prompt to <span className="font-mono text-ink">{phone}</span>. Enter your MoMo PIN to authorise <strong className="text-ink">{ghs(amount)}</strong>.
            </>
          )
        )}
      </p>
      <Facts rows={[["Campaign", campaignLine], ["Tier held", tierLine, "font-mono text-signal-good"]]} />
      {state === "waiting" && kind === "momo" ? (
        <p className="mt-4 font-mono text-body text-callout-warn-fg">{left > 0 ? `Prompt expires in ${mmss(left)}` : "Still waiting for your network…"}</p>
      ) : null}
      {state === "otp" ? (
        <form
          className="mt-4 flex flex-col gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!step.reference || otp.length < 4) return;
            startSubmit(async () => {
              const r = await submitMomoOtp(step.reference as string, otp);
              if (!r.ok) return setReason(r.error.detail);
              const next = nextScreen(r.data, "momo");
              if (next === "done") onPaid();
              else if (next === "failed") {
                setReason(r.data.display_text ?? null);
                setState("failed");
              } else setState("waiting");
            });
          }}
        >
          <input autoFocus inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))} aria-label="One-time code" className={cn(input, "text-center font-mono text-heading tracking-[0.3em]")} />
          {reason ? <p role="alert" className="text-body text-danger">{reason}</p> : null}
          <button type="submit" disabled={submitting || otp.length < 4} className="h-12 rounded-btn bg-primary font-bold text-body-lg text-primary-foreground disabled:opacity-50">
            {submitting ? "Checking…" : "Confirm payment"}
          </button>
        </form>
      ) : kind === "momo" ? (
        <button type="button" onClick={onResend} disabled={resending} className="mt-4 h-12 w-full rounded-btn border border-border font-bold text-body-lg text-ink transition-colors hover:bg-background-modal disabled:opacity-50">
          {resending ? "Sending…" : "Resend prompt"}
        </button>
      ) : null}
      <button type="button" onClick={onClose} className="mt-3 font-semibold text-body text-secondary-text hover:text-ink">
        Use a different method
      </button>
    </Overlay>
  );
}

/* ───────── Pay with Transfer (S12) ───────── */

function CopyRow({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 border-border-hairline border-b py-3 text-left last:border-0">
      <div className="min-w-0">
        <p className="text-caption text-secondary-text">{label}</p>
        <p className={cn("truncate font-bold text-body-lg text-ink", mono && "font-mono tabular-nums")}>{value}</p>
      </div>
      <button
        type="button"
        onClick={() => void navigator.clipboard?.writeText(value.replace(/\s/g, "")).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); })}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-btn border border-border px-3 font-semibold text-caption text-ink"
        aria-label={`Copy ${label.toLowerCase()}`}
      >
        {copied ? <Check className="eka-pop size-3.5 text-signal-good" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function TransferDialog({ step, onPaid, onClose }: { step: PaymentStep; onPaid: () => void; onClose: () => void }) {
  const t = step.transfer as NonNullable<PaymentStep["transfer"]>;
  const [failed, setFailed] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const left = useCountdown(t.expires_at, 30 * 60_000);
  usePaymentPoll(step.reference, !failed, onPaid, (r) => setFailed(r ?? "The transfer didn’t arrive in time. Nothing was charged."));
  const amount = Number(t.amount);
  return (
    <Overlay label="Pay by bank transfer">
      <h2 className="font-bold text-display lg:text-[1.25rem] lg:leading-[inherit] text-ink">{failed ? "Transfer not received" : sent ? "Waiting for your bank…" : "Pay by bank transfer"}</h2>
      <p className="mt-1.5 text-body text-secondary-text">
        {failed ?? (sent ? "We confirm automatically, usually within a minute of the transfer landing." : <>Send exactly <strong className="text-ink">{ghs(amount)}</strong> from your banking app or USSD. This account is for this order only.</>)}
      </p>
      {!failed ? (
        <>
          <div className="mt-4 rounded-box border border-border-card px-4">
            <CopyRow label="Bank" value={t.bank} mono={false} />
            <CopyRow label="Account name" value={t.account_name} mono={false} />
            <CopyRow label="Account number" value={t.account_number} />
            <CopyRow label="Amount (GHS)" value={amount.toLocaleString("en-GH", { minimumFractionDigits: 2 })} />
          </div>
          <p className="mt-3 font-mono text-body text-callout-warn-fg">{left > 0 ? `Account expires in ${mmss(left)}` : "This account has expired."}</p>
          {!sent ? (
            <button type="button" onClick={() => setSent(true)} className="mt-3 h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground">
              I’ve sent it
            </button>
          ) : (
            <span aria-hidden className="eka-spin mx-auto mt-4 block size-10 rounded-full border-4 border-accent/15 border-t-accent" />
          )}
        </>
      ) : null}
      <button type="button" onClick={onClose} className="mt-3 font-semibold text-body text-secondary-text hover:text-ink">
        Use a different method
      </button>
    </Overlay>
  );
}

/* ───────── Checkout ───────── */

export function CheckoutView({ campaign: c, qty, me, address, savedCards, savedWallets = [], refundSlaDays, serverNow, initialQuote, transferEnabled, walletBalance, autoPay = false }: Props) {
  // New device + new address / big wallet spend: "Confirm it's you" before paying.
  const [stepUp, setStepUp] = useState(false);
  const router = useRouter();
  const localBand = currentBand(c);
  const bands = tierBands(c);
  const [name, setName] = useState(me.full_name);
  const [phone, setPhone] = useState(nationalPhone(me.phone));
  const [addr, setAddr] = useState<Address>(address ?? { line1: "", city: "", region: "Greater Accra" });
  const [addrDirty, setAddrDirty] = useState(false);
  const [editing, setEditing] = useState(!address);
  const detected = momoProvider(me.phone);
  const defaultWallet = savedWallets.find((w) => w.is_default);
  const [method, setMethod] = useState<Method>(defaultWallet ? `wallet:${defaultWallet.id}` : (detected ?? "mtn"));
  const [momoPhone, setMomoPhone] = useState(nationalPhone(me.phone));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [placing, startPlace] = useTransition();
  const [resending, startResend] = useTransition();
  const [order, setOrder] = useState<{ id: string; code: string; access_code: string | null; authorization_url: string | null } | null>(null);
  const [dialog, setDialog] = useState<{ kind: "momo" | "card" | "transfer"; step: PaymentStep } | null>(null);
  const [quote, setQuote] = useState<Quote | null>(initialQuote);
  const [quoting, setQuoting] = useState(false);
  // A new attempt after a conflict needs a new idempotency key.
  const [keySalt, setKeySalt] = useState(0);
  // Credit is "applied to your next group buy" - on by default when there is some.
  const [useWallet, setUseWallet] = useState(walletBalance > 0);
  const clock = useServerNow(serverNow);

  // Collect from the warehouse (free) instead of delivery; extra-large items are pickup only.
  const [pickup, setPickup] = useState(false);
  const destination: Destination = pickup
    ? { ship_to: { pickup: true } }
    : address && !addrDirty
      ? { address_id: address.id }
      : { region: addr.region };
  const destKey = "ship_to" in destination ? "pickup" : "address_id" in destination ? `a:${destination.address_id}` : `r:${destination.region}`;

  // Re-quote when the destination changes (debounced; the initial quote came from the server render).
  const firstQuote = useRef(true);
  useEffect(() => {
    if (firstQuote.current && initialQuote) {
      firstQuote.current = false;
      return;
    }
    firstQuote.current = false;
    let live = true;
    setQuoting(true);
    const t = window.setTimeout(async () => {
      const r = await quoteCheckout({ campaign_id: c.id, quantity: qty, destination, use_wallet: useWallet });
      if (!live) return;
      setQuoting(false);
      if (r.ok) setQuote(r.data);
    }, 300);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destKey, keySalt, useWallet]);

  // Server numbers when we have them; the local estimate only as a fallback display.
  const band = quote?.tierId ? (bands.find((b) => b.tier.id === quote.tierId) ?? localBand) : localBand;
  const tierNo = band ? bands.indexOf(band) + 1 : 1;
  const unit = quote?.unitPrice ?? band?.price ?? 0;
  const subtotal = quote?.subtotal ?? unit * qty;
  const delivery = quote?.deliveryFee ?? (pickup ? 0 : deliveryFee(addr.region, (c as { delivery_size?: string }).delivery_size));
  const total = quote?.amountDue ?? subtotal + delivery;
  const left = Date.parse(c.deadline) - clock.getTime();
  const s = split(left);
  const p2 = (n: number) => String(n).padStart(2, "0");
  const heldFor = s.days > 0 ? `${s.days}d ${p2(s.hours)}:${p2(s.minutes)}:${p2(s.seconds)}` : `${p2(s.hours)}:${p2(s.minutes)}:${p2(s.seconds)}`;
  const code = /^\d+$/.test(c.code) ? `#GB-${c.code}` : `#${c.code}`;
  const isMomo = method === "mtn" || method === "vod" || method === "atl";
  const walletId = method.startsWith("wallet:") ? method.slice(7) : null;
  const apiMethod: PayMethod = isMomo || walletId ? "momo" : method === "transfer" ? "transfer" : method.startsWith("saved:") ? "saved_card" : "card";
  const idemKey = () => `${checkoutKey(c.id, band?.tier.id ?? "tier", qty)}${keySalt ? `-${keySalt}` : ""}`;

  function goConfirmed(id: string) {
    clearCheckoutKey(c.id, band?.tier.id ?? "tier", qty);
    router.replace(`/orders/${id}/confirmed`);
  }

  async function openPopup(accessCode: string | null | undefined, authUrl: string | null | undefined, orderId: string) {
    try {
      if (!accessCode) throw new Error("no access code");
      await loadPaystack();
      const Pop = window.PaystackPop as new () => PaystackPopInstance;
      new Pop().resumeTransaction(accessCode, {
        onSuccess: () => goConfirmed(orderId),
        onCancel: () => setError("Payment cancelled - nothing was charged. You can try again or pick another method."),
        onError: () => setError("Paystack couldn’t start the payment. Try again, or pick another method."),
      });
    } catch {
      if (authUrl) window.location.assign(authUrl);
      else setError("We couldn’t open the payment window. Check your connection and try again.");
    }
  }

  function route(step: PaymentStep, orderId: string, fallback: { access_code: string | null; authorization_url: string | null }) {
    const next = nextScreen(step, apiMethod);
    if (next === "done") return goConfirmed(orderId);
    if (next === "failed") return setError(step.display_text || "The payment didn’t go through. Nothing was charged - try again or pick another method.");
    if (next === "transfer") return setDialog({ kind: "transfer", step });
    if (next === "prompt" || next === "otp") return setDialog({ kind: apiMethod === "saved_card" ? "card" : "momo", step });
    return openPopup(step.access_code ?? fallback.access_code, step.authorization_url ?? fallback.authorization_url, orderId);
  }

  /** One clear next step per 409 / checkout error. */
  function handleConflict(err: { code: string; detail: string; body?: Record<string, unknown> }): void {
    const conflict = readConflict(err);
    switch (conflict.kind) {
      case "tier_changed":
      case "quote_changed":
        if (conflict.kind === "quote_changed" && conflict.quote) setQuote(conflict.quote);
        setKeySalt((k) => k + 1); // re-quotes via the effect, and a fresh key for the next attempt
        setNotice(conflict.message);
        return;
      case "hold_expired":
        setOrder(null);
        setDialog(null);
        setKeySalt((k) => k + 1);
        setNotice(conflict.message);
        return;
      case "not_payable":
        if (order) router.push(`/orders/${order.id}`);
        setError(conflict.message);
        return;
      case "delivery_required":
        setEditing(true);
        setFieldErr((f) => ({ ...f, line1: conflict.message }));
        return;
      default:
        setError(conflict.message);
    }
  }

  // Extra-large items aren't delivered: switch to pickup and say why.
  useEffect(() => {
    if (!pickup && quote?.delivery?.method === "delivery" && quote.delivery.available === false) {
      setPickup(true);
      toast.message(quote.delivery.reason);
    }
  }, [quote, pickup]);

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Enter the recipient’s name.";
    if (!toE164(phone)) e.phone = "Enter a valid Ghana number.";
    if (!pickup && !addr.line1.trim()) e.line1 = "Enter the delivery address.";
    if (!pickup && !addr.city.trim()) e.city = "Enter the town or city.";
    if (isMomo && !toE164(momoPhone)) e.momo = "Enter the MoMo number to charge.";
    setFieldErr(e);
    if (Object.keys(e).length) {
      setEditing(true);
      return false;
    }
    return true;
  }

  const methodArgs = () => ({
    method: apiMethod,
    ...(isMomo ? { phone: toE164(momoPhone) as string, provider: method as MomoProvider } : {}),
    ...(apiMethod === "saved_card" ? { authorization_id: method.slice(6) } : {}),
    // A saved, verified wallet: no number to type (A8).
    ...(walletId ? { authorization_id: walletId } : {}),
  });

  function pay() {
    setError(null);
    setNotice(null);
    if (!validate()) return;
    startPlace(async () => {
      if (order) {
        const again = await payOrder(order.id, methodArgs());
        if (!again.ok) return handleConflict(again.error);
        setOrder({ ...order, access_code: again.data.access_code ?? order.access_code, authorization_url: again.data.authorization_url ?? order.authorization_url });
        return route(again.data, order.id, order);
      }
      if (!address && !pickup) void saveAddress({ line1: addr.line1.trim(), city: addr.city.trim(), region: addr.region, contact_phone: toE164(phone) ?? phone });
      const res = await placeOrder(
        {
          campaign_id: c.id,
          quantity: qty,
          tier_id: quote?.tierId ?? band?.tier.id,
          ...methodArgs(),
          destination,
          ship_to: pickup
            ? { pickup: true, recipient_name: name.trim(), phone: toE164(phone) ?? phone }
            : { recipient_name: name.trim(), phone: toE164(phone) ?? phone, address: addr.line1.trim(), city: addr.city.trim(), region: addr.region },
          expected_total: quote ? quote.amountDue.toFixed(2) : undefined,
          use_wallet: useWallet,
        },
        idemKey(),
      );
      if (!res.ok) {
        // New device + new address / big wallet spend: confirm with a code, then pay again.
        if (res.error.code === "step_up_required") return void setStepUp(true);
        return handleConflict(res.error);
      }
      const { order: o, payment } = res.data;
      const next = { id: o.id, code: o.code, access_code: payment.access_code, authorization_url: payment.authorization_url };
      setOrder(next);
      rememberOrder({ id: o.id, code: o.code, reference: payment.reference, campaignId: c.id, tierId: band?.tier.id ?? "tier", quantity: qty });
      route(payment as PaymentStep, o.id, next);
    });
  }

  // Quick join: press Pay once, on arrival - with the default saved wallet selected. The
  // "quick" flag leaves the address bar so a reload never pays again.
  const autoPaid = useRef(false);
  useEffect(() => {
    if (!autoPay || autoPaid.current || !defaultWallet || method !== `wallet:${defaultWallet.id}`) return;
    autoPaid.current = true;
    const u = new URL(window.location.href);
    u.searchParams.delete("quick");
    window.history.replaceState(null, "", `${u.pathname}${u.search}`);
    pay();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  function resend() {
    if (!order) return;
    startResend(async () => {
      const r = await payOrder(order.id, methodArgs());
      if (r.ok) setDialog({ kind: "momo", step: { ...r.data } });
      else {
        setDialog(null);
        handleConflict(r.error);
      }
    });
  }

  const methods = (
    <div role="radiogroup" aria-label="Payment method" className="grid gap-2.5 lg:grid-cols-2">
      {savedWallets.map((w) => (
        <MethodOption key={w.id} on={method === `wallet:${w.id}`} onSelect={() => setMethod(`wallet:${w.id}`)} title={`${w.provider ? MOMO_PROVIDERS[w.provider] : "Mobile Money"} · ${w.masked}`} detail="Saved · confirmed yours" />
      ))}
      {(["mtn", "vod", "atl"] as const).map((p) => (
        <MethodOption key={p} on={method === p} onSelect={() => setMethod(p)} title={MOMO_PROVIDERS[p]} detail={method === p || detected === p ? momoPhone : undefined} />
      ))}
      {savedCards.map((card) => (
        <MethodOption key={card.id} on={method === `saved:${card.id}`} onSelect={() => setMethod(`saved:${card.id}`)} title={`${card.brand} · ${card.last4}`} detail={`Exp ${String(card.exp_month).padStart(2, "0")}/${String(card.exp_year).slice(-2)}`} />
      ))}
      <MethodOption on={method === "card"} onSelect={() => setMethod("card")} title={savedCards.length ? "New card" : "Debit or credit card"} detail="Visa · Mastercard - via Paystack" />
      {transferEnabled ? <MethodOption on={method === "transfer"} onSelect={() => setMethod("transfer")} title="Bank transfer" detail="From any Ghana bank app or USSD" /> : null}
    </div>
  );

  const momoNumber = isMomo ? (
    <Field label={`${MOMO_PROVIDERS[method as MomoProvider]} number to charge`} className="mt-3">
      <input className={input} inputMode="tel" autoComplete="tel-national" value={momoPhone} onChange={(e) => setMomoPhone(e.target.value)} aria-invalid={Boolean(fieldErr.momo)} />
      {fieldErr.momo ? <span className="text-caption text-danger">{fieldErr.momo}</span> : null}
    </Field>
  ) : null;

  const setA = (patch: Partial<Address>) => {
    setAddr({ ...addr, ...patch });
    setAddrDirty(true);
  };
  const addressForm = (
    <div className="grid gap-3 lg:grid-cols-2">
      <div role="radiogroup" aria-label="Delivery or pickup" className="grid grid-cols-2 gap-2 lg:col-span-2">
        {[
          { v: false, label: "Deliver to me", hint: "Fee depends on the item and your town" },
          { v: true, label: "Collect from our warehouse", hint: "Free" },
        ].map((o) => {
          const blocked = !o.v && quote?.delivery?.method === "delivery" && quote.delivery.available === false;
          return (
            <button
              key={String(o.v)}
              type="button"
              role="radio"
              aria-checked={pickup === o.v}
              disabled={blocked}
              onClick={() => setPickup(o.v)}
              className={cn("rounded-box border px-3 py-2.5 text-left disabled:opacity-50", pickup === o.v ? "border-ink" : "border-border-card")}
            >
              <span className="block font-semibold text-body text-ink">{o.label}</span>
              <span className="block text-caption text-secondary-text">{o.hint}</span>
            </button>
          );
        })}
      </div>
      <Field label="Full name">
        <input className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={Boolean(fieldErr.name)} />
        {fieldErr.name ? <span className="text-caption text-danger">{fieldErr.name}</span> : null}
      </Field>
      <Field label="Phone (for MoMo + SMS alerts)">
        <input className={cn(input, "font-mono")} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel-national" aria-invalid={Boolean(fieldErr.phone)} />
        {fieldErr.phone ? <span className="text-caption text-danger">{fieldErr.phone}</span> : null}
      </Field>
      {!pickup ? (
      <>
      <Field label="Address" className="lg:col-span-2">
        <input className={input} value={addr.line1} onChange={(e) => setA({ line1: e.target.value })} autoComplete="street-address" placeholder="House 12, Lakeside Estate, Ashaley Botwe" aria-invalid={Boolean(fieldErr.line1)} />
        {fieldErr.line1 ? <span className="text-caption text-danger">{fieldErr.line1}</span> : null}
      </Field>
      <Field label="City">
        <input className={input} value={addr.city} onChange={(e) => setA({ city: e.target.value })} autoComplete="address-level2" aria-invalid={Boolean(fieldErr.city)} />
        {fieldErr.city ? <span className="text-caption text-danger">{fieldErr.city}</span> : null}
      </Field>
      <Field label="Region">
        <Select className="h-12 lg:h-12 lg:text-body-lg" value={addr.region} onChange={(e) => setA({ region: e.target.value })} autoComplete="address-level1">
          {GHANA_REGIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
      </Field>
      </>
      ) : (
        <p className="rounded-box bg-background-modal px-3 py-2.5 text-body text-secondary-text lg:col-span-2">
          Collect it free from our warehouse once your order arrives. {quote?.delivery?.pickup?.location ?? "We'll text you the address and opening hours."}
        </p>
      )}
    </div>
  );

  const summaryLines = (
    <dl className={cn("flex flex-col gap-2 text-body transition-opacity", quoting && "opacity-60")} aria-busy={quoting}>
      <div className="flex justify-between"><dt className="text-secondary-text">Subtotal</dt><dd className="font-mono text-ink tabular-nums">{subtotal.toLocaleString("en-GH")}</dd></div>
      <div className="flex justify-between"><dt className="text-secondary-text">{quote?.delivery?.reason ?? (pickup ? "Collect from our warehouse" : deliveryLabel(addr.region, addr.city))}</dt><dd className="font-mono text-ink tabular-nums">{delivery ? delivery.toLocaleString("en-GH") : "Free"}</dd></div>
      <div className="flex justify-between"><dt className="text-secondary-text">Duty &amp; clearing</dt><dd className="text-ink">included</dd></div>
      {quote?.walletApplied ? <div className="flex justify-between"><dt className="text-secondary-text">Wallet credit</dt><dd className="font-mono text-signal-good tabular-nums">−{quote.walletApplied.toLocaleString("en-GH")}</dd></div> : null}
    </dl>
  );

  const payLabel = placing ? "Starting payment…" : total > 0 ? `Pay ${ghs(total)}` : "Place order";
  const product = (
    <div className="flex gap-3">
      <div className="size-14 shrink-0 overflow-hidden rounded-box lg:size-[52px]"><ProductImage campaign={c} caption={false} sizes="96px" /></div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-body text-ink leading-5">{c.product_title || c.title}</p>
        <p className="mt-0.5 font-mono text-caption text-secondary-text">Qty {qty} · Tier {tierNo} · {code}</p>
      </div>
      <p className="font-bold font-mono text-body-lg text-ink tabular-nums">{subtotal.toLocaleString("en-GH")}</p>
    </div>
  );
  const banner = notice ? (
    <p role="status" className="eka-rise rounded-card border border-callout-warn-border bg-callout-warn px-4 py-3 text-body text-callout-warn-fg">{notice}</p>
  ) : null;

  return (
    <>
      {/* Phone stepper + hold banner */}
      <ol aria-label="Progress" className="-mx-4 flex items-center gap-2 bg-surface px-4 py-2.5 font-semibold text-caption lg:hidden">
        <li className="flex items-center gap-1 text-signal-good"><Check className="size-3.5" aria-hidden /> Quantity</li>
        <li aria-hidden className="h-0.5 flex-1 rounded bg-signal-good" />
        <li aria-current="step" className="text-ink">② Pay</li>
        <li aria-hidden className="h-0.5 flex-1 rounded bg-border" />
        <li className="text-muted">③ Done</li>
      </ol>
      <p className="-mx-4 mb-4 bg-callout-warn px-4 py-2.5 text-body text-callout-warn-fg lg:hidden" suppressHydrationWarning>
        <span className="font-bold font-mono">{heldFor}</span> left to join at Tier {tierNo} · {ghs(unit)}
      </p>

      <div className="mb-5 hidden items-center justify-between lg:flex">
        <h1 className="font-bold text-display-lg lg:text-[1.75rem] lg:leading-[inherit] text-ink">Checkout</h1>
        <span className="rounded-box bg-callout-warn px-3 py-1.5 font-mono font-semibold text-body text-callout-warn-fg tabular-nums" suppressHydrationWarning>Tier {tierNo} held for {heldFor}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="flex flex-col gap-3 lg:gap-4">
          <div className="lg:hidden">{banner}</div>
          <Card className="lg:hidden">{product}</Card>

          <Card title="Delivery details" step={1} className="hidden lg:block">{addressForm}</Card>
          <Card className="lg:hidden">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-bold text-body-lg text-ink">Delivery address</h2>
              {!editing ? <button type="button" onClick={() => setEditing(true)} className="font-semibold text-accent text-body">Change</button> : null}
            </div>
            {editing ? (
              addressForm
            ) : (
              <p className="text-body text-secondary-text">
                {name} · {phone}
                <br />
                {[addr.line1, addr.city].filter(Boolean).join(", ")}
              </p>
            )}
          </Card>

          <Card title="Payment - full amount, held until MOQ" step={2}>
            {walletBalance > 0 ? (
              <label className="mb-3 flex items-center justify-between gap-3 rounded-card border border-signal-good/30 bg-callout-success px-4 py-3">
                <span className="text-body text-callout-success-fg">
                  <span className="block font-semibold">Use ₵{walletBalance.toLocaleString("en-GH")} credit</span>
                  <span className="block text-caption">From refunds and referrals{quote?.walletApplied ? ` - ₵${quote.walletApplied.toLocaleString("en-GH")} off this order` : ""}</span>
                </span>
                <input type="checkbox" role="switch" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="size-5 accent-[var(--color-signal-good)]" />
              </label>
            ) : null}
            {total > 0 ? methods : <p className="text-body text-secondary-text">Your credit covers the whole order - nothing to pay today.</p>}
            {total > 0 ? momoNumber : null}
          </Card>

          <Card className="lg:hidden">
            {summaryLines}
            <div className="mt-3 flex items-center justify-between border-border-hairline border-t pt-3">
              <p className="font-bold text-body-lg text-ink">Total held today</p>
              <p className="font-bold font-mono text-display lg:text-[1.5rem] lg:leading-[inherit] text-ink tabular-nums">{ghs(total)}</p>
            </div>
          </Card>
          <p className="flex gap-2 rounded-card border border-accent/20 bg-accent/5 px-4 py-3 text-body text-accent lg:hidden">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Your {ghs(total)} is held in escrow until MOQ is confirmed. You’ll get an SMS the moment the group hits {c.moq_target} units.</span>
          </p>
          {error ? <p role="alert" className="rounded-card bg-danger/10 px-4 py-3 text-body text-danger lg:hidden">{error}</p> : null}
        </div>

        <aside className="hidden lg:block">
          <Card className="sticky top-24 flex flex-col gap-4">
            <h2 className="font-bold text-body-lg text-ink">Order summary</h2>
            {product}
            <div className="flex flex-col gap-2 border-border-hairline border-t pt-4">
              <div className="flex justify-between font-mono text-caption"><span className="font-sans text-secondary-text">Campaign progress</span><span className="font-semibold text-ink">{c.committed_units} / {c.moq_target}</span></div>
              <ProgressTicks value={(c.committed_units + qty) / Math.max(1, c.moq_target)} highlightFrom={c.committed_units / Math.max(1, c.moq_target)} tone="good" />
              <p className="font-mono text-caption text-signal-good">Your {qty} unit{qty === 1 ? "" : "s"} take{qty === 1 ? "s" : ""} it to {c.committed_units + qty}</p>
            </div>
            <div className="border-border-hairline border-t pt-4">{summaryLines}</div>
            <div className="flex items-center justify-between border-border-hairline border-t pt-4">
              <p className="font-bold text-body-lg text-ink">Charged today</p>
              <p className="font-bold font-mono text-display-lg lg:text-[1.6rem] lg:leading-[inherit] text-ink tabular-nums">{ghs(total)}</p>
            </div>
            {banner}
            {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
            <button type="button" data-needs-network onClick={pay} disabled={placing || quoting} className="h-12 rounded-btn bg-primary font-bold text-body-lg text-primary-foreground transition-transform hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60">
              {payLabel}
            </button>
          <p className="mt-2 text-center text-caption text-muted">We never ask you to pay into a personal number. Every payment happens here.</p>
          <StepUpDialog open={stepUp} onClose={() => setStepUp(false)} onConfirmed={() => { setStepUp(false); pay(); }} />
            <p className="text-center text-caption text-secondary-text">
              Refunded in full within {refundSlaDays} working days if MOQ isn’t reached by {dayMonth(c.deadline)}.
            </p>
          </Card>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-border-hairline border-t bg-surface/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur lg:hidden">
        <button type="button" data-needs-network onClick={pay} disabled={placing || quoting} className="h-12 w-full rounded-btn bg-primary font-bold text-body-lg text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-60">
          {payLabel}
        </button>
          <p className="mt-2 text-center text-caption text-muted">We never ask you to pay into a personal number. Every payment happens here.</p>
      </div>

      {dialog && order && dialog.kind === "transfer" ? <TransferDialog step={dialog.step} onPaid={() => goConfirmed(order.id)} onClose={() => setDialog(null)} /> : null}
      {dialog && order && dialog.kind !== "transfer" ? (
        <ChargeDialog
          kind={dialog.kind}
          step={dialog.step}
          phone={walletId ? (savedWallets.find((w) => w.id === walletId)?.masked ?? momoPhone) : momoPhone}
          amount={total}
          campaignLine={`${c.product_title || c.title} ${code.replace("GB-", "")}`}
          tierLine={`T${tierNo} · ₵${unit.toLocaleString("en-GH")} × ${qty}`}
          onPaid={() => goConfirmed(order.id)}
          onClose={() => setDialog(null)}
          onResend={resend}
          resending={resending}
        />
      ) : null}
      <span className="sr-only" aria-live="polite">{placing ? "Starting payment" : quoting ? "Updating total" : ""}</span>
    </>
  );
}
