/**
 * Carries an invite token across the sign-in round trip: `/invite` saves
 * it here before bouncing an unauthenticated visitor to `/login`, and
 * `/login` reads it back after a successful sign-in to send them on to
 * accept it, instead of the usual landing page.
 */

const PENDING_INVITE_TOKEN_KEY = "nodora.pending_invite_token";

export function savePendingInviteToken(token: string): void {
  localStorage.setItem(PENDING_INVITE_TOKEN_KEY, token);
}

/** Reads the saved token, if any, and clears it — meant to be read once. */
export function takePendingInviteToken(): string | null {
  const token = localStorage.getItem(PENDING_INVITE_TOKEN_KEY);
  localStorage.removeItem(PENDING_INVITE_TOKEN_KEY);
  return token;
}
