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
  // Only meaningful for the "home" entry — HomePage.astro's structured
  // sections, bypassing the generic markdown-prose render that every
  // other `pages` entry still uses. CTA hrefs aren't stored here: the
  // console URL is an env var, and other hrefs are locale-prefixed
  // in-component, so only labels and the already-locale-specific
  // industry links live in content.
  home: z
    .object({
      heroHeadline: z.string(),
      heroSubhead: z.string(),
      heroCtaPrimaryLabel: z.string(),
      heroCtaSecondaryLabel: z.string(),
      fieldTitle: z.string(),
      fieldBody: z.string(),
      officeTitle: z.string(),
      officeBody: z.string(),
      syncNote: z.string(),
      featuresHeading: z.string(),
      features: z.array(
        z.object({
          title: z.string(),
          description: z.string(),
          featured: z.boolean().default(false),
        }),
      ),
      industriesHeading: z.string(),
      industries: z.array(z.object({ label: z.string(), href: z.string() })),
      closingHeadline: z.string(),
      closingCtaLabel: z.string(),
    })
    .optional(),
  // Only meaningful for the "product" entry — ProductPage.astro's structured
  // sections, bypassing the generic markdown-prose render every other
  // `pages` entry still uses (same reasoning as `home` above). CTA hrefs
  // aren't stored here for the same reason: the console URL is an env var,
  // and the pricing link is locale-prefixed in-component.
  product: z
    .object({
      heroHeadline: z.string(),
      heroSubhead: z.string(),
      fieldTitle: z.string(),
      fieldItems: z.array(z.object({ title: z.string(), description: z.string() })),
      officeTitle: z.string(),
      officeItems: z.array(z.object({ title: z.string(), description: z.string() })),
      syncNote: z.string(),
      whoHeading: z.string(),
      whoBody: z.string(),
      whoTags: z.array(z.object({ label: z.string(), href: z.string() })),
      closingHeadline: z.string(),
      ctaPrimaryLabel: z.string(),
      ctaSecondaryLabel: z.string(),
    })
    .optional(),
  // Only meaningful for `verticals` entries — VerticalPage.astro's
  // structured capabilities section, bypassing the generic markdown-prose
  // render (same reasoning as `home`/`product` above). The FAQ immediately
  // below still comes from the shared `faq` field — one Q&A shape for
  // every page type that has one.
  vertical: z
    .object({
      icon: z.enum(["construction", "roads", "energy", "mining", "infrastructure", "water"]),
      heroHeadline: z.string(),
      intro: z.string(),
      capabilitiesHeading: z.string(),
      capabilities: z.array(z.object({ title: z.string(), description: z.string() })),
      closingHeadline: z.string(),
    })
    .optional(),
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
