import { Suspense } from "react";

import { Spinner } from "@/components/ui";
import { CheckoutCallback } from "@/features/checkout/components/checkout-callback";

export const metadata = { title: "Payment" };
export const dynamic = "force-dynamic";

export default function CheckoutCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="grid place-items-center py-16">
          <Spinner className="size-8 text-accent" />
        </div>
      }
    >
      <CheckoutCallback />
    </Suspense>
  );
}
