import type { Locale } from "../lib/entry-id";

// Chrome strings (nav/footer/pricing UI) live here, separate from page
// content (Content Collections) — these aren't SEO-targeted copy, just UI
// labels every page needs regardless of what page it is.
const ui = {
  en: {
    "nav.signIn": "Sign in to the console",
    "nav.language": "Language",
    "nav.product": "Product",
    "nav.pricing": "Pricing",
    "nav.contact": "Contact",
    "footer.privacy": "Privacy Policy",
    "footer.terms": "Terms of Service",
    "footer.rights": "All rights reserved.",
    "pricing.perMonth": "/month",
    "pricing.billedAnnually": "billed annually",
    "pricing.cta": "Get started",
    "pricing.contactSales": "Contact sales",
    "pricing.mostPopular": "Most popular",
    "pricing.unlimited": "Unlimited",
    "pricing.free": "Free",
    "pricing.feature.projects": "Projects",
    "pricing.feature.users": "Users",
    "pricing.feature.storage": "Storage",
    "pricing.feature.photos": "Photo uploads",
    "pricing.feature.customClassifications": "Custom observation classifications",
    "pricing.feature.whitelabelReports": "White-label PDF reports",
    "faq.heading": "Frequently asked questions",
  },
  es: {
    "nav.signIn": "Iniciar sesión en la consola",
    "nav.language": "Idioma",
    "nav.product": "Producto",
    "nav.pricing": "Precios",
    "nav.contact": "Contacto",
    "footer.privacy": "Política de privacidad",
    "footer.terms": "Términos de servicio",
    "footer.rights": "Todos los derechos reservados.",
    "pricing.perMonth": "/mes",
    "pricing.billedAnnually": "facturado anualmente",
    "pricing.cta": "Comenzar",
    "pricing.contactSales": "Contactar ventas",
    "pricing.mostPopular": "Más popular",
    "pricing.unlimited": "Ilimitado",
    "pricing.free": "Gratis",
    "pricing.feature.projects": "Proyectos",
    "pricing.feature.users": "Usuarios",
    "pricing.feature.storage": "Almacenamiento",
    "pricing.feature.photos": "Fotos",
    "pricing.feature.customClassifications": "Clasificaciones de observación personalizadas",
    "pricing.feature.whitelabelReports": "Reportes en PDF de marca blanca",
    "faq.heading": "Preguntas frecuentes",
  },
  pt: {
    "nav.signIn": "Entrar no console",
    "nav.language": "Idioma",
    "nav.product": "Produto",
    "nav.pricing": "Preços",
    "nav.contact": "Contato",
    "footer.privacy": "Política de privacidade",
    "footer.terms": "Termos de serviço",
    "footer.rights": "Todos os direitos reservados.",
    "pricing.perMonth": "/mês",
    "pricing.billedAnnually": "cobrado anualmente",
    "pricing.cta": "Começar",
    "pricing.contactSales": "Falar com vendas",
    "pricing.mostPopular": "Mais popular",
    "pricing.unlimited": "Ilimitado",
    "pricing.free": "Grátis",
    "pricing.feature.projects": "Projetos",
    "pricing.feature.users": "Usuários",
    "pricing.feature.storage": "Armazenamento",
    "pricing.feature.photos": "Fotos",
    "pricing.feature.customClassifications": "Classificações de observação personalizadas",
    "pricing.feature.whitelabelReports": "Relatórios em PDF com marca própria",
    "faq.heading": "Perguntas frequentes",
  },
} as const satisfies Record<Locale, Record<string, string>>;

export type UiKey = keyof (typeof ui)[typeof defaultLocaleForKeys];
const defaultLocaleForKeys = "en";

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
