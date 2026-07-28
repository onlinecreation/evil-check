import { createI18n } from 'vue-i18n';

import de from './locales/de';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import it from './locales/it';
import nl from './locales/nl';

export const SUPPORTED_LOCALES = ['en', 'fr', 'es', 'nl', 'de', 'it'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = 'en';

export type MessageSchema = typeof en;

/**
 * Turns whatever the platform reports (`fr`, `fr-CA`, `FR_ca`, `zz`, undefined…)
 * into a locale we actually ship. Falls back to English.
 */
export function resolveLocale(tag: string | null | undefined): SupportedLocale {
  if (!tag) return DEFAULT_LOCALE;
  const base = tag.toLowerCase().replace('_', '-').split('-')[0];
  return (SUPPORTED_LOCALES as readonly string[]).includes(base)
    ? (base as SupportedLocale)
    : DEFAULT_LOCALE;
}

export const i18n = createI18n<[MessageSchema], SupportedLocale, false>({
  legacy: false,
  globalInjection: true,
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  // The English catalogue is the reference; anything missing elsewhere silently
  // falls back to it instead of rendering a raw key to the user.
  missingWarn: false,
  fallbackWarn: false,
  messages: { en, fr, es, nl, de, it },
});

export function setLocale(locale: SupportedLocale): void {
  i18n.global.locale.value = locale;
  document.documentElement.lang = locale;
}

export default i18n;
