import { apiFetch } from "../http/client";

export interface OrgMember {
  userId: string;
  email: string;
  name: string;
  roleId: string;
  roleName: string;
  isOwner: boolean;
}

interface MemberResponse {
  user_id: string;
  email: string;
  name: string;
  role_id: string;
  role_name: string;
  is_owner: boolean;
  created_at: string;
}

function toMember(data: MemberResponse): OrgMember {
  return {
    userId: data.user_id,
    email: data.email,
    name: data.name,
    roleId: data.role_id,
    roleName: data.role_name,
    isOwner: data.is_owner,
  };
}

export async function listOrgMembers(organizationId: string): Promise<OrgMember[]> {
  const data = await apiFetch<MemberResponse[]>(`/organizations/${organizationId}/members`);
  return data.map(toMember);
}

export async function updateOrgMemberRole(
  organizationId: string,
  userId: string,
  roleId: string,
): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/members/${userId}`, {
    method: "PATCH",
    body: { role_id: roleId },
  });
}

export async function removeOrgMember(organizationId: string, userId: string): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/members/${userId}`, { method: "DELETE" });
}

export interface Invite {
  id: string;
  email: string;
  roleId: string;
  token: string;
  createdAt: string;
  expiresAt: string;
}

interface InviteResponse {
  id: string;
  email: string;
  role_id: string;
  token: string;
  created_at: string;
  expires_at: string;
  accepted_at?: string;
}

function toInvite(data: InviteResponse): Invite {
  return {
    id: data.id,
    email: data.email,
    roleId: data.role_id,
    token: data.token,
    createdAt: data.created_at,
    expiresAt: data.expires_at,
  };
}

export async function listPendingInvites(organizationId: string): Promise<Invite[]> {
  const data = await apiFetch<InviteResponse[]>(`/organizations/${organizationId}/invites`);
  return data.map(toInvite);
}

export async function createInvite(
  organizationId: string,
  fields: { email: string; roleId: string },
): Promise<Invite> {
  return toInvite(
    await apiFetch<InviteResponse>(`/organizations/${organizationId}/invites`, {
      method: "POST",
      body: { email: fields.email, role_id: fields.roleId },
    }),
  );
}

export async function revokeInvite(organizationId: string, inviteId: string): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/invites/${inviteId}`, { method: "DELETE" });
}
