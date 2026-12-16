import { apiFetch } from "../http/client";

/** A role a member can be assigned — system or custom, scoped to an organization or a project. */
export interface AssignableRole {
  id: string;
  name: string;
  isSystem: boolean;
  isOwner: boolean;
  permissionKeys: string[];
}

interface AssignableRoleResponse {
  id: string;
  name: string;
  is_system: boolean;
  is_owner: boolean;
  permission_keys: string[];
}

function toAssignableRole(data: AssignableRoleResponse): AssignableRole {
  return {
    id: data.id,
    name: data.name,
    isSystem: data.is_system,
    isOwner: data.is_owner,
    permissionKeys: data.permission_keys,
  };
}

/** Org-scope roles assignable within organizationId (system + that org's custom roles). */
export async function listAssignableOrgRoles(organizationId: string): Promise<AssignableRole[]> {
  const data = await apiFetch<AssignableRoleResponse[]>(
    `/organizations/${organizationId}/roles/assignable?scope=organization`,
  );
  return data.map(toAssignableRole);
}

/**
 * Project-scope roles assignable on projectId — the project's owning
 * organization's system + custom project-scope roles. Pass a
 * `ceilingRoleId` (a linked organization's project_organizations.
 * ceiling_role_id) to pre-filter with the same subset-of-permissions rule
 * the backend enforces (ADR-0030, `rbac.Service.RoleWithinCeiling`), so a
 * client never offers a role the backend would reject.
 */
export async function listAssignableProjectRoles(
  projectId: string,
  ceilingRoleId?: string,
): Promise<AssignableRole[]> {
  const data = await apiFetch<AssignableRoleResponse[]>(`/projects/${projectId}/roles/assignable`);
  const roles = data.map(toAssignableRole);
  if (ceilingRoleId === undefined) return roles;

  const ceiling = roles.find((r) => r.id === ceilingRoleId);
  if (ceiling === undefined) return roles;
  return roles.filter((candidate) => isWithinCeiling(candidate, ceiling));
}

function isWithinCeiling(candidate: AssignableRole, ceiling: AssignableRole): boolean {
  if (ceiling.isOwner) return true;
  if (candidate.isOwner) return false;
  const ceilingKeys = new Set(ceiling.permissionKeys);
  return candidate.permissionKeys.every((key) => ceilingKeys.has(key));
}
