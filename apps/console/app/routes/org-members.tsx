import { useQuery } from "@tanstack/react-query";
import { Copy, Mail, UserMinus, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { AssetTypeUser, isAtLimit } from "../core/billing/billing-api";
import { entitlementsQuery } from "../core/billing/queries";
import { formatDateTime, formatRelativeTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import {
  createInvite,
  type Invite,
  type OrgMember,
  removeOrgMember,
  revokeInvite,
  updateOrgMemberRole,
} from "../core/organizations/members-api";
import {
  assignableOrgRolesQuery,
  myOrgPermissionsQuery,
  orgInvitesQuery,
  orgMembersQuery,
} from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-members";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Members — Nodora Console" }];
}

// Listing members needs only membership (any member can call it).
// Inviting, reassigning a role, and revoking an invite all require
// 'member.invite'; removing a member requires the separate 'member.
// remove' (organizations.Service.CreateInvite/UpdateMemberRole/
// RevokeInvite/RemoveMember) — permissions a plain "member" role carries
// neither of. This used to fetch pending invites and assignable roles
// unconditionally alongside the member list, so a 403 on either crashed
// the whole page for any non-admin/non-owner viewer — a real member of
// the organization, just not one who can invite or reassign roles,
// could never even see who else was in it. Checking the viewer's own
// permissions first (a call that never 403s on its own) and only then
// deciding whether to fetch invites/roles at all avoids ever making the
// request that would fail.
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [members, permissions] = await Promise.all([
    queryClient.ensureQueryData(orgMembersQuery(params.orgId)),
    queryClient.ensureQueryData(myOrgPermissionsQuery(params.orgId)),
  ]);
  const canInvite = permissions.includes("member.invite");
  const canRemove = permissions.includes("member.remove");
  const [invites, roles] = await Promise.all([
    canInvite ? queryClient.ensureQueryData(orgInvitesQuery(params.orgId)) : Promise.resolve([]),
    canInvite ? queryClient.ensureQueryData(assignableOrgRolesQuery(params.orgId)) : Promise.resolve([]),
  ]);
  return { members, invites, roles, canInvite, canRemove };
}

function initials(label: string): string {
  return label.trim().slice(0, 1).toUpperCase() || "?";
}

export default function OrgMembers({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const orgId = params.orgId;
  const timezone = useTimezone();
  const canInvite = loaderData.canInvite;
  const canRemove = loaderData.canRemove;
  const { data: members } = useQuery({ ...orgMembersQuery(orgId), initialData: loaderData.members });
  const { data: invites } = useQuery({
    ...orgInvitesQuery(orgId),
    initialData: loaderData.invites,
    enabled: canInvite,
  });
  const { data: roles } = useQuery({
    ...assignableOrgRolesQuery(orgId),
    initialData: loaderData.roles,
    enabled: canInvite,
  });
  const { data: entitlements } = useQuery({ ...entitlementsQuery(orgId), enabled: canInvite });
  const atUserLimit = isAtLimit(entitlements, AssetTypeUser);
  const roleNameById = new Map(roles.map((role) => [role.id, role.name]));

  const toast = useToast();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState(roles[0]?.id ?? "");
  const [isInviting, setIsInviting] = useState(false);
  const [memberPendingRemoval, setMemberPendingRemoval] = useState<OrgMember | null>(null);

  function refreshMembers() {
    return queryClient.invalidateQueries({ queryKey: orgMembersQuery(orgId).queryKey });
  }
  function refreshInvites() {
    return queryClient.invalidateQueries({ queryKey: orgInvitesQuery(orgId).queryKey });
  }

  async function handleRoleChange(userId: string, roleId: string) {
    try {
      await updateOrgMemberRole(orgId, userId, roleId);
      await refreshMembers();
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  async function handleRemove(userId: string) {
    try {
      await removeOrgMember(orgId, userId);
      await refreshMembers();
      toast.success(t("common.removedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (inviteRoleId === "") return;
    setIsInviting(true);
    try {
      await createInvite(orgId, { email: inviteEmail, roleId: inviteRoleId });
      setInviteEmail("");
      await refreshInvites();
      toast.success(t("common.sentSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRevoke(inviteId: string) {
    try {
      await revokeInvite(orgId, inviteId);
      await refreshInvites();
      toast.success(t("common.removedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  async function handleCopyLink(invite: Invite) {
    const url = `${window.location.origin}/invite?token=${encodeURIComponent(invite.token)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("members.linkCopied"));
    } catch {
      toast.error(t("common.somethingWentWrong"));
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Users className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("members.title")}</h1>
          <p className="text-sm text-muted">
            {canInvite || canRemove ? t("members.description") : t("members.viewOnlyNote")}
          </p>
        </div>
      </div>

      <ul className="mt-6 max-w-2xl space-y-2">
        {members.map((member) => (
          <li
            key={member.userId}
            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                {initials(member.name)}
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
                  {member.name}
                  {member.isOwner && <Badge variant="primary">{t("members.owner")}</Badge>}
                </p>
                <p className="truncate text-sm text-muted">{member.email}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {canInvite ? (
                <select
                  value={member.roleId}
                  disabled={member.isOwner}
                  onChange={(e) => void handleRoleChange(member.userId, e.target.value)}
                  className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              ) : (
                <Badge variant="neutral">{member.roleName}</Badge>
              )}
              {canRemove && !member.isOwner && (
                <Button type="button" variant="danger" onClick={() => setMemberPendingRemoval(member)}>
                  <UserMinus className="h-3.5 w-3.5" strokeWidth={2} />
                  {t("common.remove")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {canInvite && (
        <div className="mt-8 max-w-2xl rounded-xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <UserPlus className="h-4 w-4" strokeWidth={2} />
            {t("members.inviteSomeone")}
          </h2>
          {atUserLimit && (
            <p className="mt-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
              {t("members.userLimitReached")}{" "}
              <Link to={`/orgs/${orgId}/billing`} className="underline">
                {t("common.upgradePlan")}
              </Link>
            </p>
          )}
          <form onSubmit={(e) => void handleInvite(e)} className="mt-3 flex items-end gap-2">
            <label className="flex-1 text-sm">
              <span className="text-muted">{t("common.email")}</span>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="text-sm">
              <span className="text-muted">{t("common.role")}</span>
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
            <Button type="submit" disabled={isInviting || atUserLimit}>
              <Mail className="h-3.5 w-3.5" strokeWidth={2} />
              {t("members.invite")}
            </Button>
          </form>
        </div>
      )}

      {canInvite && invites.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold text-fg">{t("members.pendingInvites")}</h2>
          <ul className="mt-2 max-w-2xl space-y-2">
            {invites.map((invite) => {
              const isExpired = new Date(invite.expiresAt).getTime() < Date.now();
              return (
                <li
                  key={invite.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
                      {invite.email}
                      <Badge variant="neutral">{roleNameById.get(invite.roleId) ?? invite.roleId}</Badge>
                      <Badge variant={isExpired ? "danger" : "warning"}>
                        {isExpired ? t("members.expired") : t("members.pending")}
                      </Badge>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {t("members.sent", { time: formatRelativeTime(invite.createdAt, timezone, i18n.language) })}
                      {" · "}
                      {t("members.expiresOn", { date: formatDateTime(invite.expiresAt, timezone, i18n.language) })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button type="button" variant="secondary" onClick={() => void handleCopyLink(invite)}>
                      <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                      {t("members.copyLink")}
                    </Button>
                    <Button type="button" variant="danger" onClick={() => void handleRevoke(invite.id)}>
                      {t("common.revoke")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={memberPendingRemoval !== null}
        title={t("common.remove")}
        description={t("members.confirmRemoveMember", { name: memberPendingRemoval?.name ?? "" })}
        confirmLabel={t("common.remove")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => {
          if (memberPendingRemoval === null) return;
          const userId = memberPendingRemoval.userId;
          setMemberPendingRemoval(null);
          void handleRemove(userId);
        }}
        onCancel={() => setMemberPendingRemoval(null)}
      />
    </div>
  );
}
