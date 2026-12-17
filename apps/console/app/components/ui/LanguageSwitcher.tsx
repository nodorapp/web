import { useTranslation } from "react-i18next";
import { supportedLanguages, type SupportedLanguage } from "../../core/i18n/i18n";

const labels: Record<SupportedLanguage, string> = { en: "EN", es: "ES", pt: "PT" };

function isSupported(lang: string): lang is SupportedLanguage {
  return (supportedLanguages as readonly string[]).includes(lang);
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { i18n } = useTranslation();
  const current = isSupported(i18n.language) ? i18n.language : "en";

  return (
    <select
      value={current}
      onChange={(e) => void i18n.changeLanguage(e.target.value)}
      aria-label="Language"
      className={`rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 ${className}`}
    >
      {supportedLanguages.map((lang) => (
        <option key={lang} value={lang}>
          {labels[lang]}
        </option>
      ))}
    </select>
  );
}
