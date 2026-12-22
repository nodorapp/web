import { getCollection } from "astro:content";
import { getAbsoluteLocaleUrl } from "astro:i18n";
import { defaultLocale } from "../i18n/config";
import { parseEntryId, type Locale } from "./entry-id";

export type SeoCollectionName = "pages" | "verticals" | "legal";

export interface HreflangAlternate {
  locale: Locale;
  href: string;
}

/**
 * All published translations of one page, keyed by `hreflangGroup`
 * (ADR-0045) — the id shared across a page's translations so this can be
 * computed instead of hand-maintained per page. `slug === "home"` is the
 * one case that maps to a locale's root rather than `/<locale>/<slug>`.
 */
export async function getHreflangAlternates(
  collection: SeoCollectionName,
  hreflangGroup: string,
): Promise<HreflangAlternate[]> {
  const entries = await getCollection(collection, (entry) => entry.data.hreflangGroup === hreflangGroup);
  return entries.map((entry) => {
    const { slug, locale } = parseEntryId(entry.id);
    const path = slug === "home" ? undefined : slug;
    return { locale, href: getAbsoluteLocaleUrl(locale, path) };
  });
}

/** The alternate that also gets marked `x-default` in hreflang. */
export function getXDefaultHref(alternates: HreflangAlternate[]): string | undefined {
  return alternates.find((a) => a.locale === defaultLocale)?.href;
}
