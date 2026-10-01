import type { MetadataRoute } from "next";

/**
 * Web app manifest (served at /manifest.webmanifest): the name and icons phones
 * use for "Add to home screen". Icons come from scripts/generate-brand-assets.py.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ekatostore",
    short_name: "Ekatostore",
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
  };
}
