import { redirect } from "react-router";
import { getSessionSnapshot } from "./session";

/**
 * Called from a protected route's `clientLoader`. `clientLoader` (not
 * `loader`) is what makes this safe regardless of ADR-0038's SSR setting —
 * it only ever runs in the browser, so reading the session synchronously
 * here never hits a server render without `localStorage`.
 */
export function requireAuth(): void {
  if (!getSessionSnapshot()) {
    throw redirect("/login");
  }
}

/** Called from `/login`'s `clientLoader` — mirrors mobile's `_authGuard` bounce the other way. */
export function redirectIfAuthenticated(): void {
  if (getSessionSnapshot()) {
    throw redirect("/");
  }
}
