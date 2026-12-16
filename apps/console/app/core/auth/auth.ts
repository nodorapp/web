import {
  beginGoogleSignIn as redirectToGoogleSignIn,
  completeGoogleSignInIfPending,
  signOutOfFirebase,
} from "../firebase";
import * as authApi from "./auth-api";
import { resetActiveOrg } from "../organizations/active-org";
import { clearSession, setAuthenticated } from "./session";
import { getOrCreateDeviceId } from "./token-store";

/**
 * High-level auth actions, mirroring `AuthRepositoryImpl`. Split into two
 * calls instead of mobile's one `signInWithGoogle()` because a browser
 * redirect can't return a value to the call site that started it — the
 * result only shows up after the page reloads on `/login`.
 */

export function beginGoogleSignIn(): Promise<never> {
  return redirectToGoogleSignIn();
}

/**
 * Call on the login page's mount. If the page just came back from the
 * Google redirect, finishes the backend exchange and marks the session
 * authenticated; otherwise resolves to false (an ordinary visit to
 * `/login`, nothing to complete).
 */
export async function completeSignInAfterRedirect(): Promise<boolean> {
  const googleResult = await completeGoogleSignInIfPending();
  if (googleResult === null) return false;

  const deviceId = getOrCreateDeviceId();
  const session = await authApi.login({
    firebaseIdToken: googleResult.firebaseIdToken,
    deviceId,
  });

  setAuthenticated(session);
  return true;
}

export async function logout(): Promise<void> {
  await revokeCurrentSessionBestEffort();
  await signOutOfFirebase();
  clearSession();
  // This browser's next signed-in user must never land on a previous
  // user's active organization (ADR-0037).
  resetActiveOrg();
}

/**
 * Best-effort: a failure here (offline, session already gone, ...) still
 * signs the user out locally — ADR-0022's session list is a convenience,
 * not the source of truth for whether this browser is allowed to sign out.
 */
async function revokeCurrentSessionBestEffort(): Promise<void> {
  try {
    const deviceId = getOrCreateDeviceId();
    const sessions = await authApi.listSessions();
    const current = sessions.find((s) => s.device_id === deviceId);
    if (current !== undefined) {
      await authApi.revokeSession(current.id);
    }
  } catch {
    // Swallowed deliberately — see doc comment above.
  }
}
