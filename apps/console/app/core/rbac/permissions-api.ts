import { apiFetch } from "../http/client";

interface PermissionsResponse {
  permissions: string[];
}

/**
 * The caller's own granted permission keys in organizationId — the
 * signal a screen needs to decide what to show (an invite form, a role
 * picker, a delete button) rather than render it for everyone and let
 * the backend's 403 be the only thing standing between a viewer and an
 * action they were never allowed to take. Never 403s itself: a
 * non-member just gets an empty list.
 */
export async function listMyOrgPermissions(organizationId: string): Promise<string[]> {
  const data = await apiFetch<PermissionsResponse>(`/organizations/${organizationId}/permissions/mine`);
  return data.permissions;
}

/** listMyOrgPermissions's project-scoped counterpart. */
export async function listMyProjectPermissions(projectId: string): Promise<string[]> {
  const data = await apiFetch<PermissionsResponse>(`/projects/${projectId}/permissions/mine`);
  return data.permissions;
}
