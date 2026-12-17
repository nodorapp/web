import { type AppFailure, connectionFailure, isAppFailure } from "../http/app-failure";
import * as profileApi from "./profile-api";

/**
 * Mirrors mobile's `ActiveOrgCubit` (ADR-0037, ADR-0040): tracks which
 * organization the signed-in user landed on, read fresh from `GET /me`
 * — session-landing convenience only, never consulted to authorize a
 * request (every request still names its own organization/project id in
 * its path). Deliberately not persisted anywhere client-side, same as
 * mobile: the backend is the one place this is remembered, so a plain
 * page reload re-reads it rather than trusting a stale local copy.
 */
export type ActiveOrgState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; organizationId: string | null }
  | { status: "error"; failure: AppFailure };

let state: ActiveOrgState = { status: "idle" };
const listeners = new Set<() => void>();

function set(next: ActiveOrgState): void {
  state = next;
  for (const listener of listeners) listener();
}

export function subscribeToActiveOrg(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getActiveOrgSnapshot(): ActiveOrgState {
  return state;
}

let loading: Promise<string | null> | null = null;

/** Reads `current_organization_id` from `GET /me` once per session and caches the in-flight call. */
export function ensureActiveOrgLoaded(): Promise<string | null> {
  if (state.status === "ready") return Promise.resolve(state.organizationId);
  if (loading !== null) return loading;

  set({ status: "loading" });
  loading = profileApi
    .getMyProfile()
    .then((profile) => {
      set({ status: "ready", organizationId: profile.currentOrganizationId });
      return profile.currentOrganizationId;
    })
    .catch((error: unknown) => {
      set({ status: "error", failure: isAppFailure(error) ? error : connectionFailure() });
      throw error;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** `PATCH /me` persists the switch for next session-landing; local state updates right away for the UI. */
export async function switchOrganization(organizationId: string): Promise<void> {
  const current = await profileApi.getMyProfile();
  const updated = await profileApi.updateMyProfile({
    displayName: current.displayName,
    phone: current.phone,
    avatarUrl: current.avatarUrl,
    currentOrganizationId: organizationId,
    timezone: current.timezone,
  });
  set({ status: "ready", organizationId: updated.currentOrganizationId });
}

/** Called on logout — this browser's next signed-in user must never land on a previous user's state. */
export function resetActiveOrg(): void {
  loading = null;
  set({ status: "idle" });
}
