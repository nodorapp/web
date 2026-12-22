import type { locales } from "../i18n/config";

export type Locale = (typeof locales)[number];

/**
 * Content collection entries are keyed `[slug].[locale]` (ADR-0045), e.g.
 * the glob loader gives `home.es` as the id for `home.es.md`. Split on the
 * last dot rather than assuming no slug ever contains one.
 */
export function parseEntryId(id: string): { slug: string; locale: Locale } {
  const lastDot = id.lastIndexOf(".");
  if (lastDot === -1) {
    throw new Error(`Content entry id "${id}" is missing a .[locale] suffix`);
  }
  return {
    slug: id.slice(0, lastDot),
    locale: id.slice(lastDot + 1) as Locale,
  };
}
