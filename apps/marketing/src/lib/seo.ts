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
 * Maps a collection + slug to the URL path a page actually lives at — the
 * one place that has to know the routing convention (`pages`' `home` is a
 * locale's root, `legal` entries live under `/legal/...`), so hreflang
 * computation and page routes can't drift apart from it independently.
 */
function pathForEntry(collection: SeoCollectionName, slug: string): string | undefined {
  switch (collection) {
    case "pages":
      return slug === "home" ? undefined : slug;
    case "legal":
      return `legal/${slug}`;
    case "verticals":
      return slug;
  }
}

/**
 * All published translations of one page, keyed by `hreflangGroup`
 * (ADR-0045) — the id shared across a page's translations so this can be
 * computed instead of hand-maintained per page.
 */
export async function getHreflangAlternates(
  collection: SeoCollectionName,
  hreflangGroup: string,
): Promise<HreflangAlternate[]> {
  const entries = await getCollection(collection, (entry) => entry.data.hreflangGroup === hreflangGroup);
  return entries.map((entry) => {
    const { slug, locale } = parseEntryId(entry.id);
    return { locale, href: getAbsoluteLocaleUrl(locale, pathForEntry(collection, slug)) };
  });
}

/** The alternate that also gets marked `x-default` in hreflang. */
export function getXDefaultHref(alternates: HreflangAlternate[]): string | undefined {
  return alternates.find((a) => a.locale === defaultLocale)?.href;
}
