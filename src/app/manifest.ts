import type { MetadataRoute } from "next";

/**
 * Web app manifest (served at /manifest.webmanifest): the name and icons phones
 * use for "Add to home screen". Icons come from scripts/generate-brand-assets.py.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Ekatostore",
    short_name: "Ekatostore",
    lang: "en-GH",
    scope: "/",
    categories: ["shopping"],
    description: "Buy together. Pay import prices.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#0f1c33",
    icons: [
      { src: "/brand/ekatostore-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/ekatostore-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/ekatostore-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon.
    shortcuts: [
      { name: "Live group buys", short_name: "Live", url: "/live", icons: [{ src: "/brand/ekatostore-icon-192.png", sizes: "192x192" }] },
      { name: "My orders", short_name: "Orders", url: "/orders", icons: [{ src: "/brand/ekatostore-icon-192.png", sizes: "192x192" }] },
    ],
  };
}
