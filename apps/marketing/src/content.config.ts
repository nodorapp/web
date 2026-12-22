import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

// ADR-0045's shared frontmatter schema, one per page type. Every entry is
// keyed by `[slug].[locale].md(x)` (e.g. `home.es.md`) — src/lib/entry-id.ts
// parses that filename back into { slug, locale }, and src/lib/seo.ts groups
// entries by `hreflangGroup` to build the hreflang set automatically, so a
// page can never forget a translation's alternate link.
const seoSchema = z.object({
  title: z.string(),
  metaDescription: z.string(),
  // Self-referencing by default (Seo.astro falls back to the current URL)
  // — only set this to point a page's canonical somewhere else.
  canonical: z.string().url().optional(),
  hreflangGroup: z.string(),
  structuredDataType: z
    .enum(["Organization", "SoftwareApplication", "Product", "FAQPage", "none"])
    .default("none"),
  ogImage: z.string().optional(),
  // Only meaningful when structuredDataType is "FAQPage" — the single
  // source for both the visible FAQ section and its JSON-LD (see
  // ContentPage.astro), so the two can't drift out of sync with each other.
  faq: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
});

function seoCollection(base: string) {
  return defineCollection({
    loader: glob({
      pattern: "**/*.{md,mdx}",
      base,
      // The glob loader's default id generation runs each path segment
      // through github-slugger, which strips punctuation — "home.en.md"
      // becomes "homeen", losing the separator ADR-0045's `[slug].[locale]`
      // convention (and src/lib/entry-id.ts's parsing of it) depends on.
      // Keep the filename, minus its extension, verbatim as the id instead.
      generateId: ({ entry }) => entry.replace(/\.(?:md|mdx)$/, ""),
    }),
    schema: seoSchema,
  });
}

export const collections = {
  pages: seoCollection("./src/content/pages"),
  verticals: seoCollection("./src/content/verticals"),
  legal: seoCollection("./src/content/legal"),
};
