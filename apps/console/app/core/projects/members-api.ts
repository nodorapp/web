import { apiFetch } from "../http/client";

export interface ProjectMember {
  userId: string;
  email: string;
  name: string;
  organizationId: string;
  roleId: string;
  roleName: string;
  isActive: boolean;
}

interface MembershipResponse {
  user_id: string;
  email: string;
  name: string;
  organization_id: string;
  role_id: string;
  role_name: string;
  is_active: boolean;
}

function toMember(data: MembershipResponse): ProjectMember {
  return {
    userId: data.user_id,
    email: data.email,
    name: data.name,
    organizationId: data.organization_id,
    roleId: data.role_id,
    roleName: data.role_name,
    isActive: data.is_active,
  };
}

export async function listProjectMembers(projectId: string): Promise<ProjectMember[]> {
  const data = await apiFetch<MembershipResponse[]>(`/projects/${projectId}/members`);
  return data.map(toMember);
}

/** organizationId is which organization the member joins through — the project's own
 * owning organization for a direct member, or a linked one (ADR-0030's ceiling then applies). */
export async function addProjectMember(
  projectId: string,
  fields: { userId: string; organizationId: string; roleId: string },
): Promise<ProjectMember> {
  return toMember(
    await apiFetch<MembershipResponse>(`/projects/${projectId}/members`, {
      method: "POST",
      body: { user_id: fields.userId, organization_id: fields.organizationId, role_id: fields.roleId },
    }),
  );
}

export async function updateProjectMemberRole(
  projectId: string,
  userId: string,
  roleId: string,
): Promise<void> {
  await apiFetch<void>(`/projects/${projectId}/members/${userId}`, {
    method: "PATCH",
    body: { role_id: roleId },
  });
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  await apiFetch<void>(`/projects/${projectId}/members/${userId}`, { method: "DELETE" });
}
