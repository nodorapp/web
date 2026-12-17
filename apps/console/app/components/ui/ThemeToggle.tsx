import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toggleTheme } from "../../core/theme/theme";
import { useTheme } from "../../core/theme/use-theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
      title={theme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-bg hover:text-fg ${className}`}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" strokeWidth={2} /> : <Moon className="h-4 w-4" strokeWidth={2} />}
    </button>
  );
}
