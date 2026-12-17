/**
 * Light/dark theme — a user's explicit choice, persisted, defaulting to
 * their OS preference until they pick one (same precedence most desktop
 * apps use). `.dark` on <html> is what actually repaints the app: every
 * color token in @nodora/ui/tokens.css is re-declared under `.dark`, so
 * toggling that one class is enough — no component needs its own
 * `dark:` variant classes.
 *
 * Same `useSyncExternalStore` pattern as active-org.ts, for the same
 * reason: plain module state outside React, with a subscribe/snapshot
 * pair so any component can read it without lifting state up.
 */
export type Theme = "light" | "dark";

const STORAGE_KEY = "nodora:theme";

function systemPrefersDark(): boolean {
  // jsdom (the test environment) doesn't implement matchMedia — guard
  // rather than crash on import, and just default those tests to light.
  if (typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function resolveInitialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return systemPrefersDark() ? "dark" : "light";
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

let currentTheme: Theme = resolveInitialTheme();

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeToTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getThemeSnapshot(): Theme {
  return currentTheme;
}

export function setTheme(theme: Theme): void {
  if (theme === currentTheme) return;
  currentTheme = theme;
  localStorage.setItem(STORAGE_KEY, theme);
  applyTheme(theme);
  notify();
}

export function toggleTheme(): void {
  setTheme(currentTheme === "dark" ? "light" : "dark");
}
