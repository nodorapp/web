import type { Locale } from "../lib/entry-id";

// Chrome strings (nav/footer) live here, separate from page content
// (Content Collections) — these aren't SEO-targeted copy, just UI labels
// every page needs regardless of what page it is.
const ui = {
  en: {
    "nav.signIn": "Sign in to the console",
    "nav.language": "Language",
  },
  es: {
    "nav.signIn": "Iniciar sesión en la consola",
    "nav.language": "Idioma",
  },
  pt: {
    "nav.signIn": "Entrar no console",
    "nav.language": "Idioma",
  },
} as const satisfies Record<Locale, Record<string, string>>;

export type UiKey = keyof (typeof ui)[typeof defaultLocaleForKeys];
const defaultLocaleForKeys = "en";

export function t(locale: Locale, key: UiKey): string {
  return ui[locale][key];
}
