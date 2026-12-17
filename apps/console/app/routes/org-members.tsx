import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import {
  createInvite,
  removeOrgMember,
  revokeInvite,
  updateOrgMemberRole,
} from "../core/organizations/members-api";
import { assignableOrgRolesQuery, orgInvitesQuery, orgMembersQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-members";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Members — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [members, invites, roles] = await Promise.all([
    queryClient.ensureQueryData(orgMembersQuery(params.orgId)),
    queryClient.ensureQueryData(orgInvitesQuery(params.orgId)),
    queryClient.ensureQueryData(assignableOrgRolesQuery(params.orgId)),
  ]);
  return { members, invites, roles };
}

export default function OrgMembers({ params, loaderData }: Route.ComponentProps) {
  const orgId = params.orgId;
  const { data: members } = useQuery({ ...orgMembersQuery(orgId), initialData: loaderData.members });
  const { data: invites } = useQuery({ ...orgInvitesQuery(orgId), initialData: loaderData.invites });
  const { data: roles } = useQuery({ ...assignableOrgRolesQuery(orgId), initialData: loaderData.roles });

  const [error, setError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState(roles[0]?.id ?? "");
  const [isInviting, setIsInviting] = useState(false);

  function refreshMembers() {
    return queryClient.invalidateQueries({ queryKey: orgMembersQuery(orgId).queryKey });
  }
  function refreshInvites() {
    return queryClient.invalidateQueries({ queryKey: orgInvitesQuery(orgId).queryKey });
  }

  async function handleRoleChange(userId: string, roleId: string) {
    setError(null);
    try {
      await updateOrgMemberRole(orgId, userId, roleId);
      await refreshMembers();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    }
  }

  async function handleRemove(userId: string) {
    setError(null);
    try {
      await removeOrgMember(orgId, userId);
      await refreshMembers();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (inviteRoleId === "") return;
    setIsInviting(true);
    setError(null);
    try {
      await createInvite(orgId, { email: inviteEmail, roleId: inviteRoleId });
      setInviteEmail("");
      await refreshInvites();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRevoke(inviteId: string) {
    setError(null);
    try {
      await revokeInvite(orgId, inviteId);
      await refreshInvites();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">Members</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {members.map((member) => (
          <li key={member.userId} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
            <div>
              <p>{member.name}</p>
              <p className="text-sm text-muted">{member.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={member.roleId}
                disabled={member.isOwner}
                onChange={(e) => void handleRoleChange(member.userId, e.target.value)}
                className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              {!member.isOwner && (
                <button type="button" onClick={() => void handleRemove(member.userId)} className="text-danger underline">
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-lg font-semibold text-fg">Invite someone</h2>
      <form onSubmit={(e) => void handleInvite(e)} className="mt-2 flex max-w-lg items-end gap-2">
        <label className="flex-1">
          Email
          <input
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label>
          Role
          <select
            value={inviteRoleId}
            onChange={(e) => setInviteRoleId(e.target.value)}
            className="mt-1 block rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={isInviting} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          Invite
        </button>
      </form>

      {invites.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold text-fg">Pending invites</h2>
          <ul className="mt-2 max-w-lg space-y-2">
            {invites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
                {invite.email}
                <button type="button" onClick={() => void handleRevoke(invite.id)} className="text-danger underline">
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
