import { apiFetch } from "../http/client";

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  phone: string;
  avatarUrl: string;
  /** Session-landing convenience only (ADR-0037) — never used to authorize anything. */
  currentOrganizationId: string | null;
  /** IANA zone name (ADR-0041), or "" when unset — callers fall back to the browser's own zone. */
  timezone: string;
  /** UX signal only (show/hide the platform-admin nav) — the API re-checks this on every admin request. */
  isPlatformAdmin: boolean;
}

interface ProfileResponse {
  id: string;
  email: string;
  display_name: string;
  phone: string;
  avatar_url: string;
  current_organization_id: string;
  timezone: string;
  is_platform_admin: boolean;
}

function toProfile(data: ProfileResponse): Profile {
  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name,
    phone: data.phone,
    avatarUrl: data.avatar_url,
    currentOrganizationId: data.current_organization_id === "" ? null : data.current_organization_id,
    timezone: data.timezone,
    isPlatformAdmin: data.is_platform_admin,
  };
}

export async function getMyProfile(): Promise<Profile> {
  return toProfile(await apiFetch<ProfileResponse>("/me"));
}

/**
 * The backend's `PATCH /me` still requires `display_name`, so switching
 * the active organization re-sends the rest of the profile unchanged —
 * same workaround mobile's `switchActiveOrganization` uses, for the same
 * reason (ADR-0037: a low-frequency action, so the extra round trip to
 * read the current profile first isn't a real cost).
 */
/**
 * Starts ADR-0042's account-deletion flow: immediate soft-delete plus a
 * logout everywhere, with a 30-day grace period during which signing
 * back in cancels it. The caller is still responsible for signing out
 * locally afterward (see core/auth/auth.ts's logout()) — this only talks
 * to the backend.
 *
 * On a 409 (the caller owns an organization that still has other
 * members), the backend's JSON body's "message" already names every
 * blocking organization in plain language — apiFetch's generic
 * `AppFailure` already surfaces that string, so no special handling is
 * needed here beyond letting it propagate.
 */
export async function deleteMyAccount(): Promise<void> {
  await apiFetch<void>("/me", { method: "DELETE" });
}

export async function updateMyProfile(fields: {
  displayName: string;
  phone: string;
  avatarUrl: string;
  currentOrganizationId: string;
  timezone: string;
}): Promise<Profile> {
  return toProfile(
    await apiFetch<ProfileResponse>("/me", {
      method: "PATCH",
      body: {
        display_name: fields.displayName,
        phone: fields.phone,
        avatar_url: fields.avatarUrl,
        current_organization_id: fields.currentOrganizationId,
        timezone: fields.timezone,
      },
    }),
  );
}
