import type { TemplateTranslation, TranslationChannel } from "./types";

/**
 * Template bodies are one per language + channel (decision, design pass 3).
 * Rows created before that have no `channel`; they act as the shared wording
 * for that language until a channel gets its own row. Pure.
 */
export function pickTranslation(
  translations: readonly TemplateTranslation[] | undefined,
  language: string,
  channel: string,
): { translation: TemplateTranslation | null; exact: boolean } {
  const list = translations ?? [];
  const exact = list.find((t) => t.language === language && t.channel === channel);
  if (exact) return { translation: exact, exact: true };
  const shared = list.find((t) => t.language === language && !t.channel);
  return { translation: shared ?? null, exact: false };
}

/** Does this language have wording for this channel (its own or shared)? */
export function hasWording(translations: readonly TemplateTranslation[] | undefined, language: string, channel: string): boolean {
  return pickTranslation(translations, language, channel).translation !== null;
}

/** Body per channel for one language - what the nudge composer pre-fills. */
export function bodiesByChannel(
  translations: readonly TemplateTranslation[] | undefined,
  language: string,
  channels: readonly TranslationChannel[],
): Partial<Record<TranslationChannel, string>> {
  const out: Partial<Record<TranslationChannel, string>> = {};
  for (const c of channels) {
    const t = pickTranslation(translations, language, c).translation;
    if (t?.body) out[c] = t.body;
  }
  return out;
}
