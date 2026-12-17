import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { orgMembersQuery } from "../core/organizations/queries";
import {
  addProjectMember,
  removeProjectMember,
  updateProjectMemberRole,
} from "../core/projects/members-api";
import { deleteProject, updateProject } from "../core/projects/projects-api";
import { assignableProjectRolesQuery, projectMembersQuery, projectQuery, projectsQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/project-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Project — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [project, members, roles] = await Promise.all([
    queryClient.ensureQueryData(projectQuery(params.projectId)),
    queryClient.ensureQueryData(projectMembersQuery(params.projectId)),
    queryClient.ensureQueryData(assignableProjectRolesQuery(params.projectId)),
  ]);
  return { project, members, roles };
}

export default function ProjectDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: project } = useQuery({ ...projectQuery(projectId), initialData: loaderData.project });
  const { data: members } = useQuery({ ...projectMembersQuery(projectId), initialData: loaderData.members });
  const { data: roles } = useQuery({ ...assignableProjectRolesQuery(projectId), initialData: loaderData.roles });
  // The org's own members are the only pool this console can pick a new
  // project member from — there's no user directory/search endpoint, and
  // linking an external organization (ADR-0030) isn't built in this phase.
  const { data: orgMembers } = useQuery(orgMembersQuery(orgId));

  const navigate = useNavigate();
  const [name, setName] = useState(project.name);
  const [isFinished, setIsFinished] = useState(project.isFinished);
  const [newMemberUserId, setNewMemberUserId] = useState("");
  const [newMemberRoleId, setNewMemberRoleId] = useState(roles[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);

  function refreshMembers() {
    return queryClient.invalidateQueries({ queryKey: projectMembersQuery(projectId).queryKey });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateProject(projectId, { ...project, name, isFinished });
      await queryClient.invalidateQueries({ queryKey: projectQuery(projectId).queryKey });
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteProject(projectId);
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
      void navigate(`/orgs/${orgId}/projects`, { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsDeleting(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (newMemberUserId === "" || newMemberRoleId === "") return;
    setIsAddingMember(true);
    setError(null);
    try {
      await addProjectMember(projectId, {
        userId: newMemberUserId,
        organizationId: project.organizationId,
        roleId: newMemberRoleId,
      });
      setNewMemberUserId("");
      await refreshMembers();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsAddingMember(false);
    }
  }

  async function handleRoleChange(userId: string, roleId: string) {
    setError(null);
    try {
      await updateProjectMemberRole(projectId, userId, roleId);
      await refreshMembers();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  async function handleRemoveMember(userId: string) {
    setError(null);
    try {
      await removeProjectMember(projectId, userId);
      await refreshMembers();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  const memberUserIds = new Set(members.map((m) => m.userId));
  const addableOrgMembers = (orgMembers ?? []).filter((m) => !memberUserIds.has(m.userId));

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/projects`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{project.name}</h1>
      <nav className="mt-2 flex gap-4">
        <Link to={`/orgs/${orgId}/projects/${projectId}/observations`} className="underline">
          {t("projectDetail.observations")}
        </Link>
        <Link to={`/orgs/${orgId}/projects/${projectId}/checkreports`} className="underline">
          {t("projectDetail.checkReports")}
        </Link>
        <Link to={`/orgs/${orgId}/projects/${projectId}/minutes`} className="underline">
          {t("projectDetail.minutes")}
        </Link>
      </nav>
      {error !== null && <p className="text-danger">{error}</p>}

      <h2 className="mt-6 text-lg font-semibold text-fg">{t("projectDetail.settings")}</h2>
      <form onSubmit={(e) => void handleSaveSettings(e)} className="mt-2 max-w-sm space-y-3">
        <label className="block">
          {t("common.name")}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isFinished} onChange={(e) => setIsFinished(e.target.checked)} />
          {t("projectDetail.finished")}
        </label>
        <button type="submit" disabled={isSaving} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          {t("common.save")}
        </button>
      </form>
      <button
        type="button"
        onClick={() => void handleDelete()}
        disabled={isDeleting}
        className="mt-3 text-danger underline disabled:opacity-50"
      >
        {t("projectDetail.deleteProject")}
      </button>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("projectDetail.members")}</h2>
      <ul className="mt-2 max-w-lg space-y-2">
        {members.map((member) => (
          <li key={member.userId} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2">
            <div>
              <p>{member.name}</p>
              <p className="text-sm text-muted">{member.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={member.roleId}
                onChange={(e) => void handleRoleChange(member.userId, e.target.value)}
                className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => void handleRemoveMember(member.userId)} className="text-danger underline">
                {t("common.remove")}
              </button>
            </div>
          </li>
        ))}
        {members.length === 0 && <p className="text-muted">{t("projectDetail.noMembersYet")}</p>}
      </ul>

      {addableOrgMembers.length > 0 && (
        <form onSubmit={(e) => void handleAddMember(e)} className="mt-4 flex max-w-lg items-end gap-2">
          <label className="flex-1">
            {t("projectDetail.addMember")}
            <select
              value={newMemberUserId}
              onChange={(e) => setNewMemberUserId(e.target.value)}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">{t("projectDetail.selectMember")}</option>
              {addableOrgMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name} ({m.email})
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("common.role")}
            <select
              value={newMemberRoleId}
              onChange={(e) => setNewMemberRoleId(e.target.value)}
              className="mt-1 block rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={isAddingMember || newMemberUserId === ""}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none"
          >
            {t("projectDetail.add")}
          </button>
        </form>
      )}
    </div>
  );
}
