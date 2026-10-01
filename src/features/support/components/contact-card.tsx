import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

import { phoneDisplay } from "../support-view";

/**
 * Navy "Talk to us" / "Still need a human?" card (designs: How it works,
 * Help & support). Only configured contacts get a button; the reply line only
 * says what's configured (H4).
 */
export function ContactCard({
  title,
  line,
  whatsapp,
  phone,
  primary,
  layout = "stack",
  className,
}: {
  title: string;
  line: string | null;
  whatsapp: string | null;
  phone: string | null;
  primary: "whatsapp" | "message";
  layout?: "stack" | "row";
  className?: string;
}) {
  const btn = "inline-flex h-11 items-center justify-center gap-2 rounded-btn px-4 font-bold text-body-lg transition-[transform,background-color] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-on-solid focus-visible:outline-offset-2";
  const useWhatsapp = primary === "whatsapp" && whatsapp;
  return (
    <section aria-label={title} className={cn("rounded-card bg-nav p-5 text-on-solid", className)}>
      <h2 className="font-bold text-title">{title}</h2>
      {line ? <p className="mt-1 text-body text-nav-fg">{line}</p> : null}
      <div className={cn("mt-4 grid gap-2.5", layout === "row" && phone ? "grid-cols-2" : "grid-cols-1")}>
        {useWhatsapp ? (
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className={cn(btn, "bg-on-solid text-nav hover:bg-on-solid/90")}>
            Message on WhatsApp
          </a>
        ) : (
          <Link href="/support/new" className={cn(btn, "bg-on-solid text-nav hover:bg-on-solid/90")}>
            <MessageCircle className="size-4 lg:hidden" aria-hidden />
            Message us
          </Link>
        )}
        {phone ? (
          <a href={`tel:+${phone}`} className={cn(btn, "border border-on-solid/30 text-on-solid hover:bg-on-solid/10")}>
            {layout === "row" ? <Phone className="size-4 sm:hidden" aria-hidden /> : null}
            <span className={layout === "row" ? "hidden sm:inline" : undefined}>{layout === "row" ? "Call " : ""}</span>
            <span className="font-mono">{phoneDisplay(phone)}</span>
          </a>
        ) : null}
      </div>
    </section>
  );
}
