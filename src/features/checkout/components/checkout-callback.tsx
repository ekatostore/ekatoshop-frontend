"use client";

import { CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Card, CardBody, Spinner } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { api, unwrap } from "@/lib/api/client";
import { isApiError } from "@/lib/api/errors";

import { clearCheckoutKey } from "../idempotency";
import { clearLastOrder, readLastOrder } from "../storage";
import { PAID_ESCROW } from "../types";

type Phase = "checking" | "paid" | "pending" | "notfound";

const MAX_ATTEMPTS = 8;
const INTERVAL_MS = 2500;

interface OrderShape {
  id: string;
  code: string;
  escrow_state?: string;
}

/**
 * Where Paystack sends the buyer back. Payment is confirmed asynchronously by
 * the webhook, so the redirect lands before the order is necessarily marked
 * paid - we poll the order a few times, then either show success or a calm
 * "still confirming" with a link to track it. Backend-agnostic: the order id
 * comes from `?order=` or the id we stashed before redirecting, not from
 * Paystack's reference (there's no order-by-reference lookup).
 */
export function CheckoutCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const remembered = useRef(readLastOrder());
  const orderId = params.get("order") ?? remembered.current?.id ?? null;
  // Wallet-covered orders arrive already paid (the 201 said so) - no webhook to
  // wait on, so show success straight away rather than polling.
  const alreadyPaid = params.get("paid") === "1";

  const [phase, setPhase] = useState<Phase>(
    alreadyPaid ? "paid" : orderId ? "checking" : "notfound",
  );

  useEffect(() => {
    if (alreadyPaid) {
      const order = remembered.current;
      if (order) clearCheckoutKey(order.campaignId, order.tierId, order.quantity);
      clearLastOrder();
      return;
    }
    if (!orderId) return;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;

    const finishPaid = () => {
      const order = remembered.current;
      if (order) clearCheckoutKey(order.campaignId, order.tierId, order.quantity);
      clearLastOrder();
      setPhase("paid");
        if (orderId) router.replace(`/orders/${orderId}/confirmed`);
    };

    const poll = async () => {
      attempts += 1;
      try {
        const order = (await unwrap(
          api.GET("/api/v1/shop/orders/{id}/", { params: { path: { id: orderId } } }),
        )) as OrderShape;

        if (cancelled) return;
        if (order.escrow_state && PAID_ESCROW.has(order.escrow_state)) {
          finishPaid();
          return;
        }
      } catch (error) {
        // A 404 right after redirect can happen briefly; keep trying, then stop.
        if (isApiError(error) && error.status === 404 && attempts >= 3) {
          if (!cancelled) setPhase("notfound");
          return;
        }
      }

      if (cancelled) return;
      if (attempts >= MAX_ATTEMPTS) {
        setPhase("pending");
        return;
      }
      timer = setTimeout(poll, INTERVAL_MS);
    };

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [orderId, alreadyPaid, router]);

  // Per-order route arrives in Phase 5; link to the orders list for now.
  const orderHref = "/orders";

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-6 text-center">
      <Card className="w-full">
        <CardBody className="flex flex-col items-center gap-4 py-8">
          {phase === "checking" ? (
            <>
              <Spinner className="size-8 text-accent" />
              <div>
                <h1 className="font-semibold text-heading text-ink">Confirming your payment</h1>
                <p className="mt-1 text-body text-secondary-text">
                  This takes a few seconds. Please don&apos;t close this page.
                </p>
              </div>
            </>
          ) : null}

          {phase === "paid" ? (
            <>
              <CheckCircle2 className="size-10 text-pill-good-fg" />
              <div>
                <h1 className="font-semibold text-heading text-ink">You&apos;re in the group buy</h1>
                <p className="mt-1 text-body text-secondary-text">
                  Payment received. We&apos;ll let you know the moment the group hits its target - 
                  and refund your Mobile Money if it doesn&apos;t.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2">
                <Link href={orderHref} className={buttonVariants({ size: "responsive", block: true })}>
                  View my order
                </Link>
                <Link
                  href="/browse"
                  className={buttonVariants({ intent: "ghost", size: "responsive", block: true })}
                >
                  Keep browsing
                </Link>
              </div>
            </>
          ) : null}

          {phase === "pending" ? (
            <>
              <Clock className="size-10 text-callout-warn-fg" />
              <div>
                <h1 className="font-semibold text-heading text-ink">Still confirming</h1>
                <p className="mt-1 text-body text-secondary-text">
                  Your payment is taking a little longer to confirm. It&apos;ll appear under your
                  orders shortly - no need to pay again.
                </p>
              </div>
              <Link href={orderHref} className={buttonVariants({ size: "responsive", block: true })}>
                Go to my orders
              </Link>
            </>
          ) : null}

          {phase === "notfound" ? (
            <>
              <XCircle className="size-10 text-muted" />
              <div>
                <h1 className="font-semibold text-heading text-ink">We couldn&apos;t find that order</h1>
                <p className="mt-1 text-body text-secondary-text">
                  If you completed a payment, it&apos;ll show up under your orders. Otherwise you can
                  start again from the group buy.
                </p>
              </div>
              <Link href="/orders" className={buttonVariants({ size: "responsive", block: true })}>
                Go to my orders
              </Link>
            </>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}
