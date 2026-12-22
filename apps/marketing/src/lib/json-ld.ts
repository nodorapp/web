// JSON-LD builders. ADR-0045: `Organization` is emitted sitewide (see
// Layout.astro); `structuredDataType` from a page's frontmatter picks at
// most one more (`SoftwareApplication`/`Product`/`FAQPage`) on top of that.
// Kept as plain object builders, not a schema-org dependency — the vocabulary
// here is small enough that one isn't worth the weight.

const SITE_URL = "https://usenodora.com";
const ORG_NAME = "Nodora";

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: ORG_NAME,
    url: SITE_URL,
    // TODO: add `logo` once a real brand asset exists (nothing to point
    // at yet — this is architecture, not content/design work).
  };
}

export interface SoftwareApplicationInput {
  name: string;
  description: string;
}

export function softwareApplicationJsonLd({ name, description }: SoftwareApplicationInput) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name,
    description,
    applicationCategory: "BusinessApplication",
  };
}

export interface ProductOffer {
  name: string;
  priceUsd: number;
}

export interface ProductInput {
  name: string;
  description: string;
  offers?: ProductOffer[];
}

export function productJsonLd({ name, description, offers }: ProductInput) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    ...(offers && {
      offers: offers.map((offer) => ({
        "@type": "Offer",
        name: offer.name,
        price: offer.priceUsd,
        priceCurrency: "USD",
      })),
    }),
  };
}

export interface FaqItem {
  question: string;
  answer: string;
}

export function faqPageJsonLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
