import { beforeEach, describe, expect, it } from "vitest";
import { redirectIfAuthenticated, requireAuth } from "./guards";
import { clearSession, setAuthenticated } from "./session";

// react-router's redirect() throws a Response, not an Error — pull the
// Location header back out of it so assertions read naturally.
function redirectLocation(fn: () => void): string | null {
  try {
    fn();
  } catch (thrown) {
    if (thrown instanceof Response) return thrown.headers.get("Location");
    throw thrown;
  }
  throw new Error("expected a redirect, but none was thrown");
}

// Critical flow: route guards are the only thing standing between an
// unauthenticated visitor and a protected page, and between a signed-in
// user and the login page looping back on them. Go through session.ts's
// own setters (not token-store directly) so its cached snapshot — the
// thing getSessionSnapshot() actually reads — stays in sync, same as
// real callers (core/auth/auth.ts) do.
describe("auth guards", () => {
  beforeEach(() => {
    clearSession();
  });

  it("requireAuth redirects to /login when there's no session", () => {
    expect(redirectLocation(requireAuth)).toBe("/login");
  });

  it("requireAuth does nothing once a session exists", () => {
    setAuthenticated({ accessToken: "access", refreshToken: "refresh" });
    expect(() => requireAuth()).not.toThrow();
  });

  it("redirectIfAuthenticated does nothing when there's no session", () => {
    expect(() => redirectIfAuthenticated()).not.toThrow();
  });

  it("redirectIfAuthenticated bounces a signed-in user away from /login", () => {
    setAuthenticated({ accessToken: "access", refreshToken: "refresh" });
    expect(redirectLocation(redirectIfAuthenticated)).toBe("/");
  });
});
