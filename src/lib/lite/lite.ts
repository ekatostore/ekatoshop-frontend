/**
 * Lite mode (data saver): smaller, lighter images and fewer background checks.
 * On automatically when the phone says data is precious (Data Saver on) or the
 * connection is slow (2G/3G); buyers can also force it On or Off in Account.
 *
 * The <head> script decides before anything paints and stores the answer in a
 * cookie, so the server renders the same light images the browser will keep -
 * no double downloads, no hydration mismatch.
 */
export const LITE_COOKIE = "eka_lite";
export const LITE_PREF_KEY = "eka-lite"; // localStorage: "auto" | "on" | "off"
export type LitePref = "auto" | "on" | "off";

/** Background checks run this many times less often in lite mode. */
export const LITE_SLOWDOWN = 3;
export const pollEvery = (ms: number, lite: boolean) => (lite ? ms * LITE_SLOWDOWN : ms);

export const liteInitScript = `(function(){try{var p=localStorage.getItem('${LITE_PREF_KEY}')||'auto';var c=navigator.connection||{};var slow=!!c.saveData||/2g|3g/.test(c.effectiveType||'');var l=p==='on'||(p==='auto'&&slow);document.documentElement.setAttribute('data-lite',l?'1':'0');document.cookie='${LITE_COOKIE}='+(l?'1':'0')+';path=/;max-age=2592000;samesite=lax';}catch(e){}})();`;

/** Server side: the cookie the script wrote, or the browser's Save-Data header on a first visit. */
export function liteFromRequest(cookieValue: string | undefined, saveData: string | null): boolean {
  if (cookieValue === "1") return true;
  if (cookieValue === "0") return false;
  return (saveData ?? "").toLowerCase() === "on";
}
