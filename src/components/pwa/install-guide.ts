/**
 * Which install instructions fit this phone + browser. Pure (user agent in), so
 * it's testable and covers older phones:
 *  - iPhone/iPad before iOS 16.4: only Safari can add a site to the home screen
 *    (e.g. an iPhone 7 tops out at iOS 15) - other browsers get "open in Safari";
 *  - in-app browsers (WhatsApp, Instagram, Facebook...) can't install at all;
 *  - Android browsers without an install prompt get their menu steps.
 */
export type InstallGuide =
  | "ios-safari"            // Share -> Add to Home Screen
  | "ios-browser"           // iOS 16.4+ Chrome/Edge/Firefox: Share in the address bar
  | "ios-open-safari"       // older iOS, not Safari: open in Safari
  | "in-app"                // inside WhatsApp/Instagram/Facebook: open in the browser
  | "android-samsung"
  | "android-firefox"
  | "android-chrome"        // Chrome/others with no install prompt (older versions)
  | null;                   // desktop etc.: only the browser's own prompt, if any

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|Line\/|GSA\/|; wv\)/i;

export function iosVersion(ua: string): number | null {
  const m = /OS (\d+)[_.](\d+)/.exec(ua);
  return m ? Number(m[1]) + Number(m[2]) / 100 : null;
}

export function installGuide(ua: string, touchMac = false): InstallGuide {
  const ios = /iPhone|iPad|iPod/.test(ua) || touchMac;   // iPadOS reports itself as a Mac
  if (IN_APP.test(ua)) return "in-app";
  if (ios) {
    const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/.test(ua);
    if (!otherBrowser) return "ios-safari";
    const v = iosVersion(ua) ?? 0;
    return v >= 16.04 ? "ios-browser" : "ios-open-safari";
  }
  if (/Android/.test(ua)) {
    if (/SamsungBrowser/.test(ua)) return "android-samsung";
    if (/Firefox/.test(ua)) return "android-firefox";
    return "android-chrome";
  }
  return null;
}
