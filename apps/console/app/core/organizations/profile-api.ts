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
