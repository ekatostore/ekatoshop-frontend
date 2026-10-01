"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Card, CardBody, CardHeader, Stat } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatGhs } from "@/lib/format/money";

/** Referral code with copy-to-share, plus earnings. Credit lands in the wallet. */
export function ReferralView({
  code,
  creditEarned,
  referralCount,
}: {
  code: string;
  creditEarned: string;
  referralCount: number;
}) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => undefined);
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader title="Your referral code" />
        <CardBody className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 rounded-input-sm border border-border border-dashed bg-background-modal px-4 py-3 text-center font-mono text-heading text-ink tracking-wider">
              {code || "-"}
            </div>
            <button
              type="button"
              onClick={copy}
              disabled={!code}
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-btn-desktop border border-border text-ink hover:bg-background-modal disabled:opacity-50",
                copied && "border-progress-complete text-pill-good-fg",
              )}
              aria-label="Copy referral code"
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </button>
          </div>
          <p className="text-caption text-secondary-text">
            Share your code. When a friend places their first paid order, you both earn wallet
            credit.
          </p>
        </CardBody>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Credit earned" value={formatGhs(creditEarned)} />
        <Stat label="Friends referred" value={referralCount} />
      </div>
    </div>
  );
}
