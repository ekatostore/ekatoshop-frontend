"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";
import { waLink } from "@/features/catalog/format";

import { setSuspended } from "../actions";

/** Message on WhatsApp · Create order for customer · Suspend account. */
export function CustomerHeaderActions({
  customer,
  canEdit,
  canOrder,
}: {
  customer: { id: string; phone: string; name: string; is_suspended?: boolean };
  canEdit: boolean;
  canOrder: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const wa = waLink(customer.phone);
  const suspended = Boolean(customer.is_suspended);

  function toggle() {
    setError(null);
    startTransition(async () => {
      const res = await setSuspended(customer.id, !suspended);
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(suspended ? `${customer.name} can buy again` : `${customer.name} suspended`);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      {wa ? (
        <a href={wa} target="_blank" rel="noreferrer" className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
          Message on WhatsApp
        </a>
      ) : null}
      {canOrder && !suspended ? (
        <Link href={`/ops/customers/${customer.id}/orders/new`} className={buttonVariants({ intent: "ghost", size: "desktop", className: "flex-1 sm:flex-none" })}>
          Create order for customer
        </Link>
      ) : null}
      {canEdit ? (
        <Button intent={suspended ? "ghost" : "danger"} size="desktop" className="flex-1 sm:flex-none" onClick={() => setOpen(true)}>
          {suspended ? "Reinstate account" : "Suspend account"}
        </Button>
      ) : null}
      <Dialog
        open={open}
        onClose={pending ? () => undefined : () => setOpen(false)}
        hideClose
        title={suspended ? `Reinstate ${customer.name}?` : `Suspend ${customer.name}?`}
        description={
          suspended
            ? "They can sign in and join campaigns again."
            : "They can't sign in or join campaigns. Existing orders and refunds carry on as normal."
        }
        footer={
          <>
            <Button intent="ghost" size="desktop" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button intent={suspended ? "primary" : "critical"} size="desktop" loading={pending} onClick={toggle}>
              {suspended ? "Reinstate" : "Suspend"}
            </Button>
          </>
        }
      >
        {error ? <Callout tone="error">{error}</Callout> : null}
      </Dialog>
    </>
  );
}
