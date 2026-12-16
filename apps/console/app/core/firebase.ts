import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";

// Google-only sign-in, by redirect (ADR-0039) — no email/password, no
// other providers. The Firebase project is the same one mobile already
// uses (ADR-0029); only a Web app registration is new here.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const googleProvider = new GoogleAuthProvider();

// Resolved lazily, only once a signed-in feature actually needs it — same
// reasoning as mobile's `firebaseAuth` getter in `modules.dart`, and it
// also means a module that merely imports this file (e.g. a route's
// `clientLoader`, or a unit test) never pays Firebase's init cost or
// needs a real config to do so.
let authInstance: Auth | null = null;

function firebaseAuth(): Auth {
  authInstance ??= getAuth(initializeApp(firebaseConfig));
  return authInstance;
}

export interface FirebaseGoogleSignInResult {
  firebaseIdToken: string;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
}

/** Kicks off the Google redirect — the page navigates away. */
export function beginGoogleSignIn(): Promise<never> {
  return signInWithRedirect(firebaseAuth(), googleProvider);
}

/**
 * Call once on the login page's mount. Returns the sign-in result if the
 * page just came back from a Google redirect, or null on a normal visit
 * (equivalent to mobile's `GoogleSignIn.instance.authenticate()` return,
 * but split in two because a browser redirect can't return a value
 * synchronously the way an in-app picker does).
 */
export async function completeGoogleSignInIfPending(): Promise<FirebaseGoogleSignInResult | null> {
  const credential = await getRedirectResult(firebaseAuth());
  if (credential === null) return null;

  const user: User = credential.user;
  const firebaseIdToken = await user.getIdToken();

  return {
    firebaseIdToken,
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName,
    photoUrl: user.photoURL,
  };
}

export function signOutOfFirebase(): Promise<void> {
  return signOut(firebaseAuth());
}
