"use client";

import { AsYouType, getCountryCallingCode, type CountryCode } from "libphonenumber-js";
import { forwardRef, useState, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { formatAsYouType } from "@/lib/format/phone";

import { inputVariants } from "./variants";

export interface PhoneInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "value" | "onChange"> {
  value: string;
  /** Ghana: the national text ("24 551 7788"); other countries: the full "+44 7700 900123".
   *  Either converts with `toE164` before submitting. */
  onValueChange: (value: string) => void;
  invalid?: boolean;
}

/** Ghana first (Sailup), then where buyers and their families are (Twilio). Which countries can
 *  actually receive codes is Ops -> Settings -> Notifications; others are refused with a message. */
const COUNTRIES: { code: CountryCode; name: string }[] = [
  { code: "GH", name: "Ghana" }, { code: "NG", name: "Nigeria" }, { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" }, { code: "CA", name: "Canada" }, { code: "DE", name: "Germany" },
  { code: "IT", name: "Italy" }, { code: "NL", name: "Netherlands" }, { code: "BE", name: "Belgium" },
  { code: "FR", name: "France" }, { code: "IE", name: "Ireland" }, { code: "ZA", name: "South Africa" },
  { code: "CI", name: "Côte d’Ivoire" }, { code: "TG", name: "Togo" }, { code: "BF", name: "Burkina Faso" },
  { code: "AE", name: "UAE" },
];
const flag = (c: string) => String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));

function countryOf(value: string): CountryCode {
  if (!value.startsWith("+")) return "GH";
  const t = new AsYouType();
  t.input(value);
  return (t.getCountry() as CountryCode | undefined) ?? "GH";
}

/**
 * Phone number with a country picker. Ghana (the default) works as before - local digits,
 * formatted as you type. Another country keeps the full international number in the value,
 * so every form's `toE164(value)` reads it without changes. Saved "+44..." numbers open on
 * their own country.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { className, value, onValueChange, invalid, ...props },
  ref,
) {
  const [country, setCountry] = useState<CountryCode>(() => countryOf(value));
  const dial = `+${getCountryCallingCode(country)}`;
  const isGh = country === "GH";

  return (
    <div className={cn("flex gap-2", className)}>
      <label className="relative shrink-0">
        <span className="sr-only">Country</span>
        <select
          value={country}
          onChange={(e) => {
            const next = e.target.value as CountryCode;
            setCountry(next);
            onValueChange(next === "GH" ? "" : `+${getCountryCallingCode(next)} `);
          }}
          className={cn(inputVariants({ invalid: false }), "w-[6.25rem] appearance-none pr-6 font-mono text-secondary-text lg:w-[6.5rem]")}
          aria-label="Country"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {flag(c.code)} +{getCountryCallingCode(c.code)} {c.name}
            </option>
          ))}
        </select>
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[10px] text-muted">▼</span>
      </label>
      <input
        ref={ref}
        type="tel"
        inputMode="tel"
        autoComplete={isGh ? "tel-national" : "tel"}
        value={value}
        onChange={(event) => {
          const raw = event.target.value;
          if (isGh) return onValueChange(formatAsYouType(raw));
          const digits = raw.startsWith("+") ? raw : `${dial}${raw.replace(/^0+/, "")}`;
          onValueChange(new AsYouType(country).input(digits));
        }}
        placeholder={isGh ? "24 551 7788" : `${dial} …`}
        className={cn(inputVariants({ invalid: invalid ?? false }), "min-w-0 flex-1 font-mono tracking-wide")}
        {...props}
      />
    </div>
  );
});
