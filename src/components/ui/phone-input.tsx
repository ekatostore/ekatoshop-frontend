"use client";

import { AsYouType, getCountryCallingCode, type CountryCode } from "libphonenumber-js";
import { forwardRef, useState, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { formatAsYouType } from "@/lib/format/phone";
import { countryOptions, flag, useSmsCountries } from "@/lib/sms-countries";

import { inputVariants } from "./variants";

export interface PhoneInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size" | "value" | "onChange"> {
  value: string;
  /** Ghana: the national text ("24 551 7788"); other countries: the full "+44 7700 900123".
   *  Either converts with `toE164` before submitting. */
  onValueChange: (value: string) => void;
  invalid?: boolean;
}

function countryOf(value: string): CountryCode {
  if (!value.startsWith("+")) return "GH";
  const t = new AsYouType();
  t.input(value);
  return (t.getCountry() as CountryCode | undefined) ?? "GH";
}

/**
 * Phone number with a country picker showing exactly the countries Ops allows for sign-in
 * codes (Settings -> Notifications). Only Ghana allowed -> a plain "+233" box, as before.
 * Ghana works with local digits; another country keeps the full international number in the
 * value, so every form's `toE164(value)` reads it unchanged. Saved "+44..." numbers open on
 * their own country.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { className, value, onValueChange, invalid, ...props },
  ref,
) {
  const [country, setCountry] = useState<CountryCode>(() => countryOf(value));
  const options = countryOptions(useSmsCountries(), country);
  const dial = `+${getCountryCallingCode(country)}`;
  const isGh = country === "GH";

  return (
    <div className={cn("flex gap-2", className)}>
      {options.length > 1 ? (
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
            {options.map((c) => (
              <option key={c.code} value={c.code}>
                {flag(c.code)} {c.dial} {c.name}
              </option>
            ))}
          </select>
          <span aria-hidden className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[10px] text-muted">▼</span>
        </label>
      ) : (
        <span
          aria-hidden
          title={`${options[0]?.name ?? "Ghana"} (${dial})`}
          className={cn(inputVariants({ invalid: false }), "flex w-[4.5rem] shrink-0 items-center justify-center px-0 font-mono text-secondary-text lg:w-[4.75rem]")}
        >
          {dial}
        </span>
      )}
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
