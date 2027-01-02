// @ts-check
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// ADR-0045: path-prefix i18n on one domain (/es/, /pt/, /en/). es is the
// default/x-default locale (business call, 2027-01-01: 3 of the 4 MVP
// markets — Mexico, Colombia, Dominican Republic — are Spanish-speaking,
// Brazil alone is pt) — see src/components/Seo.astro for x-default.
// prefixDefaultLocale: true means es also gets a prefix (no un-prefixed
// root) — src/pages/index.astro handles "/" itself as a crawlable locale
// picker, Astro does not auto-redirect it.
const locales = ["en", "es", "pt"];
const defaultLocale = "es";

// https://astro.build/config
export default defineConfig({
  site: "https://usenodora.com",
  i18n: {
    defaultLocale,
    locales,
    routing: {
      prefixDefaultLocale: true,
    },
    // No `i18n.fallback` here on purpose: for a fully static build, Astro
    // injects its own fallback route at a locale's path for every entry in
    // this map — which collides with (and silently wins over, producing an
    // empty file) the real page this app already has at that same path for
    // every non-default locale. src/lib/content.ts's `getLocalizedEntry`
    // does the es/pt → en fallback ADR-0045 asks for at the content-entry
    // level instead, which doesn't have that problem.
  },
  integrations: [
    sitemap({
      i18n: {
        defaultLocale,
        locales: { en: "en", es: "es", pt: "pt" },
      },
      // The root "/" is a locale-picker splash, not indexable content
      // (see src/pages/index.astro) — only the three per-locale trees
      // belong in the sitemap.
      filter: (page) => page !== "https://usenodora.com/",
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
