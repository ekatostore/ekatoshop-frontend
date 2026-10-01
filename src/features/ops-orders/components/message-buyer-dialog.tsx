"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, Callout, Dialog, Tabs, Textarea } from "@/components/ui";

import { messageBuyer, type MessageChannel } from "../actions";

const CHANNELS: { value: MessageChannel; label: string }[] = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "sms", label: "SMS" },
  { value: "push", label: "Push" },
];

/** One-off message to the buyer about this order. Proposed endpoint: engagement/customers/{id}/message/. */
export function MessageBuyerDialog({
  open,
  onClose,
  customerId,
  name,
  phone,
  orderId,
  orderCode,
}: {
  open: boolean;
  onClose: () => void;
  customerId: string;
  name: string;
  phone: string;
  orderId: string;
  orderCode: string;
}) {
  const firstName = name.split(/\s+/)[0] || "there";
  const [channel, setChannel] = useState<MessageChannel>("whatsapp");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setBody(`Hi ${firstName}, about your order ${orderCode}: `);
      setError(null);
    }
  }, [open, firstName, orderCode]);

  const smsSegments = Math.max(1, Math.ceil(body.length / 160));

  function send() {
    setError(null);
    startTransition(async () => {
      const res = await messageBuyer(customerId, { channel, body: body.trim(), orderId });
      if (!res.ok) {
        setError(res.error.detail);
        return;
      }
      toast.success(`Message sent to ${firstName}`);
      onClose();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      size="md"
      hideClose
      title={`Message ${name}`}
      description={phone}
      footerStart={
        channel === "sms" ? (
          <span className="font-mono text-caption text-secondary-text">
            {body.length} chars · {smsSegments} SMS
          </span>
        ) : null
      }
      footer={
        <>
          <Button intent="ghost" size="desktop" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button size="desktop" loading={pending} disabled={!body.trim()} onClick={send}>
            Send
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {error ? <Callout tone="error">{error}</Callout> : null}
        <Tabs
          tabs={CHANNELS}
          value={channel}
          onValueChange={(v) => setChannel(v as MessageChannel)}
          className="-mt-2 border-b-0"
        />
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-label="Message"
          className="min-h-28"
        />
      </div>
    </Dialog>
  );
}
