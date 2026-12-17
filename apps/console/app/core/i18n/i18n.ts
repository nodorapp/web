import i18next from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";
import pt from "./locales/pt.json";

export const supportedLanguages = ["en", "es", "pt"] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

// Detector order: a previous explicit choice (localStorage) wins, then the
// browser's own language list, then `fallbackLng` below. The same
// "explicit choice persists, otherwise follow the environment" precedent
// as core/theme/theme.ts.
void i18next
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, es: { translation: es }, pt: { translation: pt } },
    fallbackLng: "en",
    supportedLngs: [...supportedLanguages],
    // So `i18n.language` is always a bare "en"/"es"/"pt" — otherwise a
    // browser reporting "en-US" or "pt-BR" would still load the right
    // resources but leave the active-language string not matching any
    // of our three codes, breaking the language switcher's selection.
    load: "languageOnly",
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "nodora:language",
      caches: ["localStorage"],
    },
    interpolation: { escapeValue: false },
  });

export default i18next;
