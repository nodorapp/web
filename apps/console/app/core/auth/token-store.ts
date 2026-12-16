/**
 * Mirrors mobile's `SecureStorageService`, with the one deliberate
 * difference ADR-0039 calls for: there's no browser equivalent of a
 * secure keychain, so the access JWT lives in memory only (lost on a
 * full page reload, reacquired via refresh) and the refresh token lives
 * in `localStorage` — a named, accepted XSS trade-off, not an oversight.
 */

const REFRESH_TOKEN_KEY = "nodora.refresh_token";
const DEVICE_ID_KEY = "nodora.device_id";

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function hasSession(): boolean {
  return getRefreshToken() !== null;
}

export function setTokens(tokens: { accessToken: string; refreshToken: string }): void {
  accessToken = tokens.accessToken;
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function clearTokens(): void {
  accessToken = null;
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/** Stable per-browser id (ADR-0022's per-device session, applied to web). */
export function getOrCreateDeviceId(): string {
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  if (existing !== null) return existing;

  const created = crypto.randomUUID();
  localStorage.setItem(DEVICE_ID_KEY, created);
  return created;
}
