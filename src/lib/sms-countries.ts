"use client";

import { AsYouType, getCountryCallingCode, isSupportedCountry, type CountryCode } from "libphonenumber-js";
import { useEffect, useState } from "react";

/**
 * The countries whose numbers can receive sign-in codes - Ops -> Settings -> Notifications
 * (otp_allowed_countries), served by /api/v1/shop/config/. Loaded once per visit and shared
 * by every phone field. Falls back to Ghana.
 */
interface CodeCountries { sms: CountryCode[]; email: CountryCode[] }
let cached: CodeCountries | null = null;
let pending: Promise<CodeCountries> | null = null;

function load(): Promise<CodeCountries> {
  pending ??= fetch("/api/v1/shop/config/", { headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { sms_countries?: unknown; email_code_countries?: unknown } | null) => {
      const sms = Array.isArray(d?.sms_countries) ? d.sms_countries : [];
      const email = Array.isArray(d?.email_code_countries) ? d.email_code_countries : [];
      cached = { sms: cleanCodes(sms), email: email.length ? cleanCodes(email) : [] };   // cleanCodes falls back to GH
      return cached;
    })
    .catch(() => (cached = { sms: ["GH"], email: [] }));
  return pending;
}

export function cleanCodes(raw: unknown[]): CountryCode[] {
  const out = raw.map((c) => String(c).trim().toUpperCase()).filter((c): c is CountryCode => isSupportedCountry(c));
  return out.length ? [...new Set(out)] : ["GH"];
}

/** Both lists: countries whose codes are texted, and those whose codes are emailed. */
export function useCodeCountries(): CodeCountries {
  const [lists, setLists] = useState<CodeCountries>(cached ?? { sms: ["GH"], email: [] });
  useEffect(() => {
    let live = true;
    void load().then((l) => live && setLists(l));
    return () => {
      live = false;
    };
  }, []);
  return lists;
}

/** Every country a phone field should offer: texted ones first, then emailed ones. */
export function useSmsCountries(): CountryCode[] {
  const { sms, email } = useCodeCountries();
  return [...new Set([...sms, ...email])];
}

const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export const countryName = (c: string) => names?.of(c) ?? c;

export interface CountryOption { code: CountryCode; name: string; dial: string }

/** Ghana first, then alphabetical; the current number's country is kept even if no longer allowed. */
export function countryOptions(allowed: CountryCode[], current?: CountryCode): CountryOption[] {
  const codes = new Set<CountryCode>(allowed);
  if (current) codes.add(current);
  return [...codes]
    .map((code) => ({ code, name: countryName(code), dial: `+${getCountryCallingCode(code)}` }))
    .sort((a, b) => (a.code === "GH" ? -1 : b.code === "GH" ? 1 : a.name.localeCompare(b.name)));
}

/** The country of what's typed in a phone field: "+44 ..." -> GB; local digits -> GH. */
export function regionOfTyped(value: string): CountryCode {
  if (!value.trim().startsWith("+")) return "GH";
  const t = new AsYouType();
  t.input(value.trim());
  return (t.getCountry() as CountryCode | undefined) ?? "GH";
}

