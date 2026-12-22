import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";

// Google-only sign-in, by popup (ADR-0039 originally called for redirect,
// amended: redirect's getRedirectResult relies on a cross-domain storage
// relay with the authDomain that current Chrome's third-party storage
// partitioning breaks on localhost — it silently resolves null, no error,
// so sign-in looks like it completes and then just bounces back to the
// login screen. Popup avoids that relay entirely: the result comes back
// directly from the call that opened it). The Firebase project is the
// same one mobile already uses (ADR-0029); only a Web app registration
// is new here.
// measurementId is optional (core/monitoring/analytics.ts no-ops without
// it, ADR-0015) — everything else here is required for sign-in itself.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const googleProvider = new GoogleAuthProvider();

// Resolved lazily, only once a signed-in feature actually needs it — same
// reasoning as mobile's `firebaseAuth` getter in `modules.dart`, and it
// also means a module that merely imports this file (e.g. a route's
// `clientLoader`, or a unit test) never pays Firebase's init cost or
// needs a real config to do so. Shared with core/monitoring/analytics.ts
// (initializeApp throws if called a second time for the same default
// app), which is why this one instance is exported rather than each
// caller making its own.
let appInstance: ReturnType<typeof initializeApp> | null = null;

export function firebaseApp(): ReturnType<typeof initializeApp> {
  appInstance ??= initializeApp(firebaseConfig);
  return appInstance;
}

let authInstance: Auth | null = null;

function firebaseAuth(): Auth {
  authInstance ??= getAuth(firebaseApp());
  return authInstance;
}

export interface FirebaseGoogleSignInResult {
  firebaseIdToken: string;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
}

/** Opens the Google sign-in popup and resolves once the user completes it. */
export async function signInWithGoogle(): Promise<FirebaseGoogleSignInResult> {
  const credential = await signInWithPopup(firebaseAuth(), googleProvider);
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
