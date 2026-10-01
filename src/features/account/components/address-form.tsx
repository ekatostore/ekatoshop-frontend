"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type InputHTMLAttributes } from "react";

import { Button, Select } from "@/components/ui";
import { GHANA_REGIONS } from "@/features/checkout/types";
import { deliveryFee } from "@/features/shop/campaign-math";
import { cn } from "@/lib/cn";
import { toE164 } from "@/lib/format/phone";

import { previewDeliveryFee, saveAddress, type AddressInput } from "../account-actions";

const input = "h-12 w-full rounded-btn border border-border bg-surface px-3.5 text-input-mobile text-ink outline-none transition-[border-color,box-shadow] hover:border-muted focus:border-accent focus:ring-2 focus:ring-accent/25";

/** Add / edit delivery address (design). Shows the delivery fee for this address before saving. */
export function AddressForm({ initial, id, returnTo = "/account/addresses", regions = [] }: { initial: AddressInput; id?: string; returnTo?: string; regions?: Array<{ name: string; towns: string[] }> }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [preview, setPreview] = useState<{ fee: number; typical_days: { min: number; max: number } | null } | null>(null);
  const set = (patch: Partial<AddressInput>) => setV((s) => ({ ...s, ...patch }));

  useEffect(() => {
    let live = true;
    const t = window.setTimeout(async () => {
      const p = await previewDeliveryFee(v.region);
      if (live) setPreview(p);
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [v.region]);

  const fee = preview?.fee ?? deliveryFee(v.region);
  const towns = regions.find((r) => r.name === v.region)?.towns ?? [];

  function submit() {
    const e: Record<string, string> = {};
    if (v.recipient_name.trim().length < 2) e.recipient_name = "Enter the name we should ask for.";
    if (!toE164(v.contact_phone)) e.contact_phone = "Enter a Ghana number the driver can call.";
    if (!v.city.trim()) e.city = "Enter the city or town.";
    if (v.line1.trim().length < 3) e.line1 = "Enter the street address.";
    setErrors(e);
    if (Object.keys(e).length) return;
    start(async () => {
      setError(null);
      const r = await saveAddress({ ...v, contact_phone: toE164(v.contact_phone) ?? v.contact_phone, notes: v.notes?.trim() || undefined }, id);
      if (!r.ok) {
        const f = r.error.fieldErrors ?? {};
        setErrors(Object.fromEntries(Object.entries(f).map(([k, m]) => [k, m[0] ?? ""])));
        setError(r.error.detail);
        return;
      }
      router.replace(returnTo);
      router.refresh();
    });
  }

  const field = (key: keyof AddressInput, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="flex flex-col gap-1.5">
      <span className="font-medium text-caption text-secondary-text">{label}</span>
      <input className={cn(input, key === "contact_phone" && "font-mono")} value={String(v[key] ?? "")} onChange={(e) => set({ [key]: e.target.value } as Partial<AddressInput>)} aria-invalid={Boolean(errors[key])} {...props} />
      {errors[key] ? <span className="text-caption text-danger">{errors[key]}</span> : null}
    </label>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4"
    >
      {field("recipient_name", "Full name", { autoComplete: "name" })}
      {field("contact_phone", "Phone for the driver", { inputMode: "tel", autoComplete: "tel-national" })}
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-caption text-secondary-text">Region</span>
        <Select className="h-12 lg:h-12 lg:text-body-lg" value={v.region} onChange={(e) => set({ region: e.target.value })} autoComplete="address-level1">
          {(regions.length ? regions.map((r) => r.name) : [...GHANA_REGIONS]).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
      </label>
      {field("city", "City / town", { autoComplete: "address-level2", list: towns.length ? "eka-towns" : undefined })}
      {towns.length ? (
        <datalist id="eka-towns">
          {towns.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      ) : null}
      {field("line1", "Street address", { autoComplete: "street-address" })}
      {field("area", "Area / landmark", { placeholder: "East Legon, near A&C Mall" })}
      {field("notes", "Delivery notes (optional)", { placeholder: "Call on arrival, gate is blue" })}

      <dl className="flex flex-col gap-2 rounded-box bg-background-modal px-4 py-3.5 text-body" aria-live="polite">
        <div className="flex justify-between"><dt className="text-secondary-text">Delivery fee for this address</dt><dd className="font-bold font-mono text-ink">₵ {fee.toLocaleString("en-GH")}</dd></div>
        {preview?.typical_days ? (
          <div className="flex justify-between"><dt className="text-secondary-text">Typical delivery</dt><dd className="text-ink">{preview.typical_days.min === preview.typical_days.max ? preview.typical_days.max : `${preview.typical_days.min} – ${preview.typical_days.max}`} days after dispatch</dd></div>
        ) : null}
      </dl>

      <label className="flex items-center gap-3">
        <input type="checkbox" checked={v.is_default} onChange={(e) => set({ is_default: e.target.checked })} className="size-5 accent-[var(--color-primary)]" />
        <span className="text-body text-ink">Make this my default address</span>
      </label>
      {error ? <p role="alert" className="text-body text-danger">{error}</p> : null}
      <Button type="submit" size="mobile" block loading={pending} className="mt-1 font-bold text-body-lg">
        {pending ? "Saving…" : "Save address"}
      </Button>
    </form>
  );
}
