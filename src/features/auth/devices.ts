/**
 * "Two other devices" - wording for sessions signed out by a password reset.
 * A plain module (no "use client"): the /password-updated page renders on the
 * server and calls this directly, which a function from a client module can't be.
 */
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

export function otherDevices(n: number, capital = true): string {
  const word = n < WORDS.length ? (WORDS[n] as string) : String(n);
  const w = capital ? word : word.toLowerCase();
  return `${w} other device${n === 1 ? "" : "s"}`;
}
