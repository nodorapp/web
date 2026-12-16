import { useSyncExternalStore } from "react";
import { getSessionSnapshot, subscribeToSession } from "./session";

/** True once a session exists; re-renders on login/logout. */
export function useSession(): boolean {
  return useSyncExternalStore(subscribeToSession, getSessionSnapshot);
}
