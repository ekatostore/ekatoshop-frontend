"use client";

import { AsYouType, getCountryCallingCode, type CountryCode } from "libphonenumber-js";
import { forwardRef, useState, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { formatAsYouType } from "@/lib/format/phone";
import { countryOptions, useSmsCountries } from "@/lib/sms-countries";

import { CountrySelect, dialCode, Flag } from "./country-select";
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
 * Phone number with a country picker (flag + dial code, the shared CountrySelect) showing
 * exactly the countries Ops allows for sign-in codes (Settings -> Notifications). Only one
 * allowed -> a plain flag + "+233" box. Ghana works with local digits; another country keeps
 * the full international number in the value, so every form's `toE164(value)` reads it
 * unchanged. Saved "+44..." numbers open on their own country.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { className, value, onValueChange, invalid, disabled, ...props },
  ref,
) {
  const [country, setCountry] = useState<CountryCode>(() => countryOf(value));
  const options = countryOptions(useSmsCountries(), country);
  const dial = `+${getCountryCallingCode(country)}`;
  const isGh = country === "GH";
  // The country box already shows "+33", so the field shows only the local part (like Ghana's
  // "054 845 2849"). The VALUE stays international ("+33 5 26 45 26 65") so every form's
  // toE164(value) reads it unchanged.
  const shown = isGh ? value : value.startsWith(dial) ? value.slice(dial.length).trimStart() : value;

  return (
    <div className={cn("flex gap-2", className)}>
      {options.length > 1 ? (
        <CountrySelect
          compact
          showDial
          clearable={false}
          disabled={disabled}
          ariaLabel="Country"
          value={country}
          options={options.map((o) => o.code)}
          onChange={(code) => {
            if (!code) return;
            const next = code as CountryCode;
            setCountry(next);
            onValueChange(next === "GH" ? "" : `${dialCode(next)} `);
          }}
        />
      ) : (
        <span
          title={`${options[0]?.name ?? "Ghana"} (${dial})`}
          className={cn(inputVariants({ invalid: false }), "flex w-[6.75rem] shrink-0 items-center gap-2 px-2.5 font-mono text-secondary-text")}
        >
          <Flag code={country} />
          {dial}
        </span>
      )}
      <input
        ref={ref}
        type="tel"
        inputMode="tel"
        autoComplete={isGh ? "tel-national" : "tel"}
        value={shown}
        disabled={disabled}
        onChange={(event) => {
          const raw = event.target.value;
          if (isGh) return onValueChange(formatAsYouType(raw));
          // Pasted "+33 ..." stays as is; typed local digits get the code (a leading 0 dropped).
          const local = raw.replace(/[^\d+]/g, "");
          if (!local) return onValueChange("");
          const full = local.startsWith("+") ? local : `${dial}${local.replace(/^0+/, "")}`;
          onValueChange(new AsYouType(country).input(full));
        }}
        placeholder={isGh ? "24 551 7788" : "Phone number"}
        className={cn(inputVariants({ invalid: invalid ?? false }), "min-w-0 flex-1 font-mono tracking-wide")}
        {...props}
      />
    </div>
  );
});
