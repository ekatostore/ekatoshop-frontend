"use client";

import { MoreHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Button, Menu, MenuItem } from "@/components/ui";
import { buttonVariants } from "@/components/ui/variants";

import { CancelRefundDialog } from "./cancel-refund-dialog";
import { EditQuantityDialog, type EditQuantityProps } from "./edit-quantity-dialog";
import { HoldOrderDialog } from "./hold-order-dialog";
import { MessageBuyerDialog } from "./message-buyer-dialog";
import { RecordPaymentDialog } from "./record-payment-dialog";

type Open = null | "message" | "quantity" | "cancel" | "hold" | "record-payment";
const DEEP_LINKS: Open[] = ["message", "quantity", "cancel", "hold", "record-payment"];

export interface OrderHeaderActionsProps {
  order: {
    id: string;
    code: string;
    isHeld: boolean;
    quantity: number;
    totalLabel: string;
    campaignCode: string;
    customerId: string;
    customerName: string;
    customerPhone: string;
    methodLabel: string;
  };
  quantity: Omit<EditQuantityProps, "open" | "onClose" | "orderId" | "code" | "campaignCode" | "quantity">;
  can: {
    edit: boolean;
    message: boolean;
    /** Campaign open, order awaiting MOQ, money held. */
    changeQuantity: boolean;
    /** Money held and the campaign short of target. */
    cancel: boolean;
    recordPayment: boolean;
  };
  /** Why a disabled button is disabled, shown as its tooltip. */
  lockedReason?: string;
}

/**
 * Order detail top-bar actions, as designed: Message buyer · Edit quantity ·
 * Cancel & refund, with hold and manual payment under the overflow. The
 * master list's NEXT ACTION links deep-open a dialog with `?action=`.
 */
export function OrderHeaderActions({ order, quantity, can, lockedReason }: OrderHeaderActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState<Open>(null);

  useEffect(() => {
    const requested = params.get("action") as Open;
    if (requested && DEEP_LINKS.includes(requested)) {
      setOpen(requested);
      // Drop the param so a refresh or back doesn't reopen it.
      router.replace(pathname, { scroll: false });
    }
  }, [params, pathname, router]);

  const close = () => setOpen(null);
  const showMore = can.edit;

  return (
    <>
      {can.message ? (
        <Button intent="ghost" size="desktop" onClick={() => setOpen("message")}>
          Message buyer
        </Button>
      ) : null}
      {can.edit ? (
        <Button
          intent="ghost"
          size="desktop"
          disabled={!can.changeQuantity}
          title={can.changeQuantity ? undefined : lockedReason}
          onClick={() => setOpen("quantity")}
          className="hidden sm:inline-flex"
        >
          Edit quantity
        </Button>
      ) : null}
      {can.edit ? (
        <Button
          intent="danger"
          size="desktop"
          disabled={!can.cancel}
          title={can.cancel ? undefined : lockedReason}
          onClick={() => setOpen("cancel")}
        >
          Cancel &amp; refund
        </Button>
      ) : null}
      {showMore ? (
        <Menu
          trigger={
            <span className={buttonVariants({ intent: "ghost", size: "desktop", className: "w-[34px] px-0" })}>
              <MoreHorizontal className="size-4" aria-label="More actions" />
            </span>
          }
        >
          <MenuItem onSelect={() => setOpen("hold")}>{order.isHeld ? "Release hold" : "Put on hold"}</MenuItem>
          {can.recordPayment ? <MenuItem onSelect={() => setOpen("record-payment")}>Record a payment</MenuItem> : null}
          <div className="sm:hidden">
            <MenuItem onSelect={() => setOpen("quantity")}>Edit quantity</MenuItem>
          </div>
        </Menu>
      ) : null}

      {can.message ? (
        <MessageBuyerDialog
          open={open === "message"}
          onClose={close}
          customerId={order.customerId}
          name={order.customerName}
          phone={order.customerPhone}
          orderId={order.id}
          orderCode={order.code}
        />
      ) : null}
      {can.edit ? (
        <>
          <EditQuantityDialog
            {...quantity}
            open={open === "quantity" && can.changeQuantity}
            onClose={close}
            orderId={order.id}
            code={order.code}
            campaignCode={order.campaignCode}
            quantity={order.quantity}
          />
          <CancelRefundDialog
            open={open === "cancel" && can.cancel}
            onClose={close}
            orderId={order.id}
            code={order.code}
            amountLabel={order.totalLabel}
            units={order.quantity}
            campaignCode={order.campaignCode}
            methodLabel={order.methodLabel}
          />
          <HoldOrderDialog
            open={open === "hold"}
            onClose={close}
            orderId={order.id}
            code={order.code}
            isHeld={order.isHeld}
          />
          <RecordPaymentDialog
            open={open === "record-payment" && can.recordPayment}
            onClose={close}
            orderId={order.id}
            totalLabel={order.totalLabel}
          />
        </>
      ) : null}
    </>
  );
}
