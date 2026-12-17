import { signInWithGoogle as signInWithGooglePopup, signOutOfFirebase } from "../firebase";
import * as authApi from "./auth-api";
import { resetActiveOrg } from "../organizations/active-org";
import { clearSession, setAuthenticated } from "./session";
import { getOrCreateDeviceId } from "./token-store";

/** High-level auth actions, mirroring mobile's `AuthRepositoryImpl.signInWithGoogle()`. */

export async function signInWithGoogle(): Promise<void> {
  const googleResult = await signInWithGooglePopup();

  const deviceId = getOrCreateDeviceId();
  const session = await authApi.login({
    firebaseIdToken: googleResult.firebaseIdToken,
    deviceId,
  });

  setAuthenticated(session);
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
