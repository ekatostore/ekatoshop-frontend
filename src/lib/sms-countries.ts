"use client";

import { getCountryCallingCode, isSupportedCountry, type CountryCode } from "libphonenumber-js";
import { useEffect, useState } from "react";

/**
 * The countries whose numbers can receive sign-in codes - Ops -> Settings -> Notifications
 * (otp_allowed_countries), served by /api/v1/shop/config/. Loaded once per visit and shared
 * by every phone field. Falls back to Ghana.
 */
let cached: CountryCode[] | null = null;
let pending: Promise<CountryCode[]> | null = null;

function load(): Promise<CountryCode[]> {
  pending ??= fetch("/api/v1/shop/config/", { headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { sms_countries?: unknown } | null) => {
      cached = cleanCodes(Array.isArray(d?.sms_countries) ? d.sms_countries : []);
      return cached;
    })
    .catch(() => (cached = ["GH"]));
  return pending;
}

export function cleanCodes(raw: unknown[]): CountryCode[] {
  const out = raw.map((c) => String(c).trim().toUpperCase()).filter((c): c is CountryCode => isSupportedCountry(c));
  return out.length ? [...new Set(out)] : ["GH"];
}

export function useSmsCountries(): CountryCode[] {
  const [list, setList] = useState<CountryCode[]>(cached ?? ["GH"]);
  useEffect(() => {
    let live = true;
    void load().then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export const countryName = (c: string) => names?.of(c) ?? c;
export const flag = (c: string) => String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));

export interface CountryOption { code: CountryCode; name: string; dial: string }

/** Ghana first, then alphabetical; the current number's country is kept even if no longer allowed. */
export function countryOptions(allowed: CountryCode[], current?: CountryCode): CountryOption[] {
  const codes = new Set<CountryCode>(allowed);
  if (current) codes.add(current);
  return [...codes]
    .map((code) => ({ code, name: countryName(code), dial: `+${getCountryCallingCode(code)}` }))
    .sort((a, b) => (a.code === "GH" ? -1 : b.code === "GH" ? 1 : a.name.localeCompare(b.name)));
}
