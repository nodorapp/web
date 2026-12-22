import { getEntry } from "astro:content";
import { localeFallback } from "../i18n/config";
import type { Locale } from "./entry-id";
import type { SeoCollectionName } from "./seo";

/**
 * Looks up `[slug].[locale]`, falling back to `[slug].[localeFallback[locale]]`
 * (ADR-0045: es/pt fall back to en) when that translation doesn't exist yet.
 */
export async function getLocalizedEntry(collection: SeoCollectionName, slug: string, locale: Locale) {
  const direct = await getEntry(collection, `${slug}.${locale}`);
  if (direct) return direct;

  const fallback = localeFallback[locale];
  if (!fallback) return undefined;
  return getEntry(collection, `${slug}.${fallback}`);
}
