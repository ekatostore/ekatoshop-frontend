import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

import { fontSize, radius } from "@/styles/tokens";

/**
 * tailwind-merge must be told about our custom scales. Without this it can't
 * tell `text-body` (font-size) from `text-ink` (colour) and will drop one.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: Object.keys(fontSize) }],
      rounded: [{ rounded: Object.keys(radius) }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
