import { describe, expect, it } from "vitest";

import { installGuide } from "./install-guide";

const UA = {
  iphone7Safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1",
  iphone7Chrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/109.0.5414.83 Mobile/15E148 Safari/604.1",
  iphoneChrome17: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1",
  iphoneWhatsApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/23.20.79",
  androidChrome: "Mozilla/5.0 (Linux; Android 8.1.0; TECNO KB7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.104 Mobile Safari/537.36",
  androidSamsung: "Mozilla/5.0 (Linux; Android 9; SM-J600F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/17.0 Chrome/96.0.4664.104 Mobile Safari/537.36",
  androidInstagram: "Mozilla/5.0 (Linux; Android 11; SM-A105F Build/RP1A.200720.012; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Instagram 312.0",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36",
};

describe("install instructions per phone", () => {
  it("older iPhones: Safari gets the steps; other browsers are told to open Safari", () => {
    expect(installGuide(UA.iphone7Safari)).toBe("ios-safari");
    expect(installGuide(UA.iphone7Chrome)).toBe("ios-open-safari");
    expect(installGuide(UA.iphoneChrome17)).toBe("ios-browser");
  });

  it("in-app browsers are told to open the real browser", () => {
    expect(installGuide(UA.iphoneWhatsApp)).toBe("in-app");
    expect(installGuide(UA.androidInstagram)).toBe("in-app");
  });

  it("Android browsers get their own menu steps", () => {
    expect(installGuide(UA.androidChrome)).toBe("android-chrome");
    expect(installGuide(UA.androidSamsung)).toBe("android-samsung");
  });

  it("iPad (reports as a Mac) and desktop", () => {
    expect(installGuide(UA.desktop.replace("Windows NT 10.0; Win64; x64", "Macintosh; Intel Mac OS X 10_15_7"), true)).toBe("ios-safari");
    expect(installGuide(UA.desktop)).toBeNull();
  });
});
