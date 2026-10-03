/**
 * Short share links: `ekatostore.com/c/2044-hp-250-g9` (CampaignAdmin.share_url).
 * The number is the campaign code's digits (CMP-2044 → 2044); the rest is a
 * readable slug that the resolver ignores, so renaming a campaign never
 * breaks a link already posted in WhatsApp.
 */

/** `"2044-hp-250-g9"` → `{ code: "2044", words: "hp 250 g9" }`; null if no leading number. */
export function parseShareSlug(slug: string): { code: string; words: string } | null {
  const match = /^(\d+)(?:-(.*))?$/.exec(decodeURIComponent(slug).trim());
  if (!match) return null;
  return { code: match[1]!, words: (match[2] ?? "").replace(/-+/g, " ").trim() };
}

