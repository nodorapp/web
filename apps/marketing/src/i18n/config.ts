// Single source of truth for the locale list, mirrored into
// astro.config.mjs's `i18n` block (Astro's config can't import from `src`,
// so that copy has to stay a literal — keep the two in sync by hand, same
// convention as packages/ui's tokens.css/tokens.ts pair).
export const locales = ["en", "es", "pt"] as const;
// es is the default/x-default locale (ADR-0045 amendment, 2027-01-01) —
// most MVP markets are Spanish-speaking.
export const defaultLocale = "es";

export const localeNames: Record<(typeof locales)[number], string> = {
  en: "English",
  es: "Español",
  pt: "Português",
};

// Content-level mirror of astro.config.mjs's `i18n.fallback` — used by
// src/lib/content.ts to resolve a missing translation at the content-entry
// level. Kept explicit here rather than relying on Astro's own route-level
// i18n fallback, which is designed around literal per-locale page folders
// and doesn't apply to the single `[locale]` dynamic route this app uses.
export const localeFallback: Partial<Record<(typeof locales)[number], (typeof locales)[number]>> = {
  es: "en",
  pt: "en",
};
