"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { customerLogout } from "@/features/auth/actions";
import { MOMO_PROVIDERS, nationalPhone, type MomoProvider } from "@/features/shop/campaign-math";
import { Sheet } from "@/features/shop/components/sheet";
import type { ShopAddress } from "@/features/shop/server";
import { cn } from "@/lib/cn";

import { deleteAddress, makeDefaultAddress, makeDefaultMethod, removePaymentMethod, saveNotifPrefs } from "../account-actions";
import type { NotifPrefs, PaymentMethod } from "../server";
import { InfoNote, KebabMenu, Panel, Toggle } from "./ui";

/* ───────── Desktop side navigation ───────── */

const NAV = [
  { href: "/account", label: "Profile", exact: true },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/payments", label: "Payment & payouts" },
  { href: "/account/notifications", label: "Notifications" },
  { href: "/saved", label: "Saved campaigns" },
  { href: "/requests", label: "My requests" },
  { href: "/account/refunds", label: "Refunds" },
  { href: "/support", label: "Help & support" },
];

export function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="Account" className="sticky top-24 flex flex-col gap-1 rounded-card border border-border-card bg-surface p-2">
      {NAV.map((n) => {
        const on = n.exact ? path === n.href || path === "/account/profile" : path.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cn("rounded-btn px-3 py-2.5 font-medium text-body transition-colors", on ? "bg-primary font-semibold text-primary-foreground" : "text-secondary-text hover:bg-background-modal hover:text-ink")}>
            {n.label}
          </Link>
        );
      })}
      <div className="mt-1 border-border-hairline border-t pt-1">
        <SignOutButton className="w-full rounded-btn px-3 py-2.5 text-left font-medium text-body text-danger transition-colors hover:bg-background-modal disabled:opacity-60" />
      </div>
    </nav>
  );
}

/* ───────── Addresses ───────── */

type Address = ShopAddress & { recipient_name?: string | null; notes?: string | null; open_orders_count?: number | null };

const place = (a: Address) => [a.area, a.city].filter(Boolean).join(", ");

export function AddressesCard({ addresses, variant = "card", title = "Addresses" }: { addresses: Address[]; variant?: "card" | "page"; title?: string }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<Address | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sorted = [...addresses].sort((a, b) => Number(b.is_default) - Number(a.is_default));
  const add = <Link href="/account/addresses/new" className="font-semibold text-accent text-body hover:underline">+ Add{variant === "card" ? " address" : ""}</Link>;

  return (
    <Panel title={title} action={variant === "card" ? add : undefined}>
      <ul className="flex flex-col gap-2.5">
        {sorted.map((a) => {
          const heading = a.label ? `${a.label}${a.is_default ? " · default" : ""}` : [a.line1, place(a)].filter(Boolean).join(" · ");
          const fee = a.delivery_fee !== null && a.delivery_fee !== undefined ? `₵${Number(a.delivery_fee).toLocaleString("en-GH")} delivery` : null;
          return (
            <li key={a.id} className={cn("rounded-card border px-4 py-3 transition-colors", a.is_default ? "border-2 border-accent bg-accent/5" : "border-border-card")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-body text-ink">{heading}</p>
                  {a.label ? <p className="text-body text-secondary-text">{[a.line1, a.line2].filter(Boolean).join(", ")}</p> : null}
                  <p className="text-caption text-secondary-text">
                    {a.label ? [place(a), a.region].filter(Boolean).join(" · ") : [a.is_default ? "Default" : null, fee].filter(Boolean).join(" · ") || a.region}
                  </p>
                  {a.contact_phone && !a.is_default && variant === "page" ? <p className="text-caption text-muted">Contact {nationalPhone(a.contact_phone)}</p> : null}
                  {!a.is_default && variant === "page" ? (
                    <button type="button" disabled={pending} onClick={() => start(async () => { const r = await makeDefaultAddress(a.id); if (r.ok) router.refresh(); else setError(r.error.detail); })} className="mt-1 font-semibold text-accent text-caption hover:underline">
                      Make default
                    </button>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-3 text-caption">
                  <Link href={`/account/addresses/${a.id}`} className="font-semibold text-accent hover:underline">Edit</Link>
                  {variant === "page" ? (
                    <button type="button" onClick={() => setRemoving(a)} className="font-semibold text-danger hover:underline">Remove</button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
        {sorted.length === 0 ? <li className="text-body text-secondary-text">No saved addresses yet - add one and checkout is a tap.</li> : null}
      </ul>
      {variant === "page" ? (
        <Link href="/account/addresses/new" className="mt-2.5 flex h-11 items-center justify-center rounded-btn border border-border font-bold text-body text-ink hover:bg-background-modal">+ Add address</Link>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-body text-danger">{error}</p> : null}

      <Sheet
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={removing ? `Remove ${removing.label || removing.area || removing.line1} address?` : "Remove address?"}
        footer={
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                removing &&
                start(async () => {
                  const r = await deleteAddress(removing.id);
                  if (!r.ok) {
                    setError(r.error.code === "address_in_use" ? "An open order is still being delivered there, so it can’t be removed yet." : r.error.detail);
                  } else router.refresh();
                  setRemoving(null);
                })
              }
              className="h-12 rounded-btn border border-danger/30 bg-surface font-bold text-body-lg text-danger disabled:opacity-60"
            >
              {pending ? "Removing…" : "Remove address"}
            </button>
            <button type="button" onClick={() => setRemoving(null)} className="h-12 rounded-btn border border-border bg-surface font-bold text-body-lg text-ink">Keep it</button>
          </div>
        }
      >
        <p className="pb-2 text-body text-secondary-text">
          {removing?.open_orders_count === 0
            ? "No open order is being delivered there, so nothing is affected. You can add it again later."
            : removing?.open_orders_count
              ? `${removing.open_orders_count} open order${removing.open_orders_count === 1 ? " is" : "s are"} being delivered there and will still go to this address. You can add it again later.`
              : "Orders you’ve already placed keep the address they were placed with. You can add it again later."}
        </p>
      </Sheet>
    </Panel>
  );
}

/* ───────── Payment methods ───────── */

const SHORT: Record<MomoProvider, string> = { mtn: "MTN MoMo", vod: "Telecel Cash", atl: "AirtelTigo Money" };

export function methodTitle(m: PaymentMethod): string {
  if (m.type === "momo") return MOMO_PROVIDERS[(m.provider ?? "") as MomoProvider] ?? "Mobile Money";
  return `${m.brand ? m.brand[0]?.toUpperCase() + m.brand.slice(1) : "Card"} ···· ${m.last4 ?? ""}`;
}
export function methodSub(m: PaymentMethod): string {
  if (m.type === "momo") return m.masked ? nationalPhone(m.masked) : "";
  return m.exp_month ? `exp ${String(m.exp_month).padStart(2, "0")}/${String(m.exp_year ?? "").slice(-2)}` : "";
}

export function PaymentMethodsCard({ methods, fallbackMomo, title = "Payment & payout", compact = false }: { methods: PaymentMethod[]; fallbackMomo?: string | null; title?: string; compact?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const act = (fn: () => Promise<{ ok: boolean; error?: { detail: string } }>) => start(async () => { const r = await fn(); if (r.ok) router.refresh(); else setError(r.error?.detail ?? "Something went wrong."); });
  // Until MoMo wallets are saved methods (A8), the phone that paid is how refunds come back (D5).
  const rows: PaymentMethod[] = methods.length || !fallbackMomo ? methods : [{ id: "phone", type: "momo", provider: null, masked: fallbackMomo, is_default: true }];

  return (
    <Panel title={title} action={<Link href="/account/payments/new" className="font-semibold text-accent text-body hover:underline">+ Add{compact ? "" : " method"}</Link>}>
      <ul>
        {rows.map((m, i) => (
          <li key={m.id} className={cn("flex items-center justify-between gap-3 py-3", i > 0 && "border-border-hairline border-t")}>
            <div className="min-w-0">
              <p className="font-bold text-body text-ink">{compact && m.type === "momo" ? `${SHORT[(m.provider ?? "") as MomoProvider] ?? "MoMo"} · ${methodSub(m)}` : methodTitle(m)}</p>
              <p className={cn("font-mono text-caption", compact && m.is_default ? "text-signal-good" : "text-secondary-text")}>
                {compact ? [m.is_default ? "default" : null, m.type === "card" ? methodSub(m) : null].filter(Boolean).join(" · ") : methodSub(m)}
              </p>
            </div>
            {m.id === "phone" ? null : compact ? (
              <KebabMenu
                label={`Options for ${methodTitle(m)}`}
                items={[...(!m.is_default ? [{ label: "Make default", onSelect: () => act(() => makeDefaultMethod(m.id)) }] : []), { label: "Remove", danger: true, onSelect: () => act(() => removePaymentMethod(m.id)) }]}
              />
            ) : m.is_default ? (
              <span className="rounded-[6px] bg-callout-success px-2 py-0.5 font-semibold text-caption text-callout-success-fg">Default</span>
            ) : (
              <button type="button" onClick={() => act(() => removePaymentMethod(m.id))} className="font-semibold text-accent text-caption hover:underline">Remove</button>
            )}
          </li>
        ))}
        {rows.length === 0 ? <li className="py-2 text-body text-secondary-text">No saved methods. You can pay with MoMo or card at checkout.</li> : null}
      </ul>
      {error ? <p role="alert" className="mt-2 text-body text-danger">{error}</p> : null}
      {!compact ? <InfoNote className="mt-3">Refunds always return to the method you paid with. Keep your MoMo number current so failed campaigns pay back automatically.</InfoNote> : null}
    </Panel>
  );
}

/* ───────── Notification preferences ───────── */

const PREFS: Array<{ key: keyof NotifPrefs; label: string }> = [
  { key: "moq_reached", label: "MOQ reached on my orders" },
  { key: "shipping_updates", label: "Shipping updates" },
  { key: "closing_soon", label: "Campaigns closing soon" },
  // "New campaigns & deals (WhatsApp)" returns with the WhatsApp integration.
];

export function NotifPrefsCard({ prefs }: { prefs: NotifPrefs }) {
  const [state, setState] = useState(prefs);
  const [error, setError] = useState<string | null>(null);
  return (
    <Panel title="Notify me about">
      <ul>
        {PREFS.map((p, i) => (
          <li key={p.key} className={cn("flex items-center justify-between gap-3 py-3", i > 0 && "border-border-hairline border-t")}>
            <span className="text-body text-ink">{p.label}</span>
            <Toggle
              label={p.label}
              checked={state[p.key]}
              onChange={async (v) => {
                setError(null);
                setState((s) => ({ ...s, [p.key]: v }));
                const r = await saveNotifPrefs({ [p.key]: v });
                if (!r.ok) {
                  setState((s) => ({ ...s, [p.key]: !v }));
                  setError(r.error.detail);
                }
              }}
            />
          </li>
        ))}
      </ul>
      <p className="mt-1 text-caption text-muted">Payment, refund and security messages are always sent.</p>
      {error ? <p role="alert" className="mt-1 text-body text-danger">{error}</p> : null}
    </Panel>
  );
}

export function SignOutButton({ className }: { className?: string } = {}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { await customerLogout(); router.replace("/"); router.refresh(); })} className={className ?? "w-full py-3.5 text-left font-semibold text-body text-danger disabled:opacity-60"}>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
