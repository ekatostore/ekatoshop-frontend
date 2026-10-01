import { AsYouType, parsePhoneNumberFromString } from "libphonenumber-js/min";

/**
 * Phone is the customer's unique identity on the backend and must be exact
 * E.164. Everything the person types goes through here before it's sent.
 */

export const DEFAULT_COUNTRY = "GH" as const;
export const DEFAULT_DIAL_CODE = "+233";

/** `"024 551 7788"` → `"+233245517788"`, or null if it isn't a valid number. */
export function toE164(input: string, country = DEFAULT_COUNTRY): string | null {
  const parsed = parsePhoneNumberFromString(input, country);
  return parsed?.isValid() ? parsed.number : null;
}

export function isValidPhone(input: string, country = DEFAULT_COUNTRY): boolean {
  return toE164(input, country) !== null;
}

/** `"+233245517788"` → `"024 551 7788"` for display. */
export function formatNational(input: string, country = DEFAULT_COUNTRY): string {
  const parsed = parsePhoneNumberFromString(input, country);
  return parsed?.formatNational() ?? input;
}

/** Progressive formatting while typing. */
export function formatAsYouType(input: string, country = DEFAULT_COUNTRY): string {
  return new AsYouType(country).input(input);
}

/**
 * `"+233245517788"` → `"024 ••• 7788"`. Used where the backend doesn't send a
 * masked value and we're masking a number the person just typed.
 */
export function maskPhone(input: string, country = DEFAULT_COUNTRY): string {
  const national = formatNational(input, country).replace(/\s+/g, "");
  if (national.length < 7) return input;
  return `${national.slice(0, 3)} ••• ${national.slice(-4)}`;
}
