import { clearTokens, hasSession, setTokens } from "./token-store";

/**
 * Mirrors mobile's `AuthNotifier` — the one place route guards and the UI
 * ask "are we signed in", kept in sync with the token store. A plain
 * subscribe/snapshot pair (not a class) so it plugs into React's
 * `useSyncExternalStore` directly.
 */
// Lazy, not read at module scope: this module is reachable from route
// files, which this app's SSR dev/build also evaluates on the server —
// where there's no `localStorage` to read (see ADR-0038; the console is
// meant to be a client-only SPA, but nothing stops a route module from
// being imported server-side first).
let isAuthenticated: boolean | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeToSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSessionSnapshot(): boolean {
  isAuthenticated ??= hasSession();
  return isAuthenticated;
}

export function setAuthenticated(tokens: { accessToken: string; refreshToken: string }): void {
  setTokens(tokens);
  isAuthenticated = true;
  notify();
}

/** Local-only: revoking the backend session and signing out of Firebase/Google are the caller's job first (see core/auth/auth.ts). */
export function clearSession(): void {
  clearTokens();
  isAuthenticated = false;
  notify();
}
