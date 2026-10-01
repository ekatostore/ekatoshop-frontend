"use client";

import { Toaster as SonnerToaster } from "sonner";

import { palette, radius, shadow } from "@/styles/tokens";

/** Toast styling is inline because sonner renders outside our Tailwind tree. */
export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      toastOptions={{
        style: {
          background: palette.surface,
          color: palette.ink,
          border: `1px solid ${palette.border}`,
          borderRadius: radius.box,
          boxShadow: shadow.modal,
          fontFamily: "var(--font-plex-sans)",
          fontSize: "13px",
        },
      }}
    />
  );
}
