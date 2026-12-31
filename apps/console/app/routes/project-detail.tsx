import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  ClipboardCheck,
  FileText,
  ListChecks,
  MapPin,
  Ruler,
  Settings,
  Trash2,
  TrendingUp,
  UserMinus,
  Users,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { ObservationClassificationBars } from "../components/projects/ObservationClassificationBars";
import { ProjectProgressChart } from "../components/projects/ProjectProgressChart";
import { ProjectsMap } from "../components/projects/ProjectsMap";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ComplianceMeter } from "../components/ui/ComplianceMeter";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { StatCard } from "../components/ui/StatCard";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { checkReportsQuery } from "../core/checklists/queries";
import { formatDateTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { minutesQuery } from "../core/minutes/queries";
import { translateClassificationLabel } from "../core/observations/classification-labels";
import { observationClassificationsQuery, observationsQuery } from "../core/observations/queries";
import { orgMembersQuery } from "../core/organizations/queries";
import { summarizeCheckReports, summarizeMinutes, summarizeObservations } from "../core/projects/kpis";
import {
  addProjectMember,
  type ProjectMember,
  removeProjectMember,
  updateProjectMemberRole,
} from "../core/projects/members-api";
import { translateCategoryLabel } from "../core/projects/category-labels";
import { deleteProject, type ProjectAddress, updateProject } from "../core/projects/projects-api";
import { addProgressSnapshot } from "../core/projects/progress-api";
import {
  assignableProjectRolesQuery,
  myProjectPermissionsQuery,
  projectCategoriesQuery,
  projectMembersQuery,
  projectProgressQuery,
  projectQuery,
  projectsQuery,
} from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/project-detail";

const emptyAddress: ProjectAddress = { street: "", city: "", state: "", postalCode: "", country: "" };
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

function todayAsDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export function meta(_: Route.MetaArgs) {
  return [{ title: "Project — Nodora Console" }];
}

// project/members/progress all gate on plain project membership
// (projects.Service's FindMembership checks) — any member can load them.
// assignableProjectRolesQuery alone requires 'project.manage_team'
// (projects.Service.ListAssignableRoles), which only the "manager" role
// carries — "collaborator"/"inspector"/"observer" don't. Fetching it
// unconditionally alongside the rest used to 403 and crash this whole
// page for any member who wasn't a manager, even though they had a
// perfectly legitimate project role. Checking the viewer's own
// permissions first (never 403s on its own) and only then deciding
// whether to fetch roles at all avoids ever making the request that
// would fail.
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [project, members, progress, permissions, observations, checkReports, minutes, classifications] =
    await Promise.all([
      queryClient.ensureQueryData(projectQuery(params.projectId)),
      queryClient.ensureQueryData(projectMembersQuery(params.projectId)),
      queryClient.ensureQueryData(projectProgressQuery(params.projectId)),
      queryClient.ensureQueryData(myProjectPermissionsQuery(params.projectId)),
      queryClient.ensureQueryData(observationsQuery(params.projectId)),
      queryClient.ensureQueryData(checkReportsQuery(params.projectId)),
      queryClient.ensureQueryData(minutesQuery(params.projectId)),
      queryClient.ensureQueryData(observationClassificationsQuery(params.orgId)),
    ]);
  const canManageTeam = permissions.includes("project.manage_team");
  const roles = canManageTeam
    ? await queryClient.ensureQueryData(assignableProjectRolesQuery(params.projectId))
    : [];
  return { project, members, roles, progress, permissions, observations, checkReports, minutes, classifications };
}

export default function ProjectDetail({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const timezone = useTimezone();
  const { orgId, projectId } = params;
  const { data: project } = useQuery({ ...projectQuery(projectId), initialData: loaderData.project });
  const { data: members } = useQuery({ ...projectMembersQuery(projectId), initialData: loaderData.members });
  const { data: permissions } = useQuery({
    ...myProjectPermissionsQuery(projectId),
    initialData: loaderData.permissions,
  });
  const canManageTeam = permissions.includes("project.manage_team");
  const canUpdateProject = permissions.includes("project.update");
  const canDeleteProject = permissions.includes("project.delete");
  const canLogProgress = permissions.includes("project.log_progress");
  const { data: roles } = useQuery({
    ...assignableProjectRolesQuery(projectId),
    initialData: loaderData.roles,
    enabled: canManageTeam,
  });
  const { data: progress } = useQuery({ ...projectProgressQuery(projectId), initialData: loaderData.progress });
  const { data: categories } = useQuery(projectCategoriesQuery());
  const { data: observations } = useQuery({ ...observationsQuery(projectId), initialData: loaderData.observations });
  const { data: checkReports } = useQuery({ ...checkReportsQuery(projectId), initialData: loaderData.checkReports });
  const { data: minutes } = useQuery({ ...minutesQuery(projectId), initialData: loaderData.minutes });
  const { data: classifications } = useQuery({
    ...observationClassificationsQuery(orgId),
    initialData: loaderData.classifications,
  });
  // The org's own members are the only pool this console can pick a new
  // project member from — there's no user directory/search endpoint, and
  // linking an external organization (ADR-0030) isn't built in this phase.
  const { data: orgMembers } = useQuery({ ...orgMembersQuery(orgId), enabled: canManageTeam });

  const navigate = useNavigate();
  const [name, setName] = useState(project.name);
  const [isFinished, setIsFinished] = useState(project.isFinished);
  const [address, setAddress] = useState<ProjectAddress>(project.address ?? emptyAddress);
  const [investmentAmount, setInvestmentAmount] = useState(project.investmentAmount?.toString() ?? "");
  const [surfaceArea, setSurfaceArea] = useState(project.surfaceArea?.toString() ?? "");
  const [startedAt, setStartedAt] = useState(project.startedAt ?? "");
  const [finishedAt, setFinishedAt] = useState(project.finishedAt ?? "");
  const [categoryId, setCategoryId] = useState(project.categoryId ?? "");
  const [newMemberUserId, setNewMemberUserId] = useState("");
  const [newMemberRoleId, setNewMemberRoleId] = useState(roles[0]?.id ?? "");
  const toast = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [memberPendingRemoval, setMemberPendingRemoval] = useState<ProjectMember | null>(null);
  const [progressDate, setProgressDate] = useState(todayAsDateInput());
  const [progressPercent, setProgressPercent] = useState("");
  const [isLoggingProgress, setIsLoggingProgress] = useState(false);

  function refreshMembers() {
    return queryClient.invalidateQueries({ queryKey: projectMembersQuery(projectId).queryKey });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProject(projectId, {
        name,
        isFinished,
        address,
        investmentAmount: investmentAmount.trim() === "" ? null : Number(investmentAmount),
        surfaceArea: surfaceArea.trim() === "" ? null : Number(surfaceArea),
        startedAt: startedAt === "" ? null : startedAt,
        finishedAt: finishedAt === "" ? null : finishedAt,
        categoryId: categoryId === "" ? null : categoryId,
      });
      await queryClient.invalidateQueries({ queryKey: projectQuery(projectId).queryKey });
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogProgress(e: React.FormEvent) {
    e.preventDefault();
    if (progressPercent.trim() === "") return;
    setIsLoggingProgress(true);
    try {
      await addProgressSnapshot(projectId, { recordedOn: progressDate, percent: Number(progressPercent) });
      setProgressPercent("");
      await queryClient.invalidateQueries({ queryKey: projectProgressQuery(projectId).queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsLoggingProgress(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteProject(projectId);
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
      toast.success(t("common.deletedSuccessfully"));
      void navigate(`/orgs/${orgId}/projects`, { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsDeleting(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (newMemberUserId === "" || newMemberRoleId === "") return;
    setIsAddingMember(true);
    try {
      await addProjectMember(projectId, {
        userId: newMemberUserId,
        organizationId: project.organizationId,
        roleId: newMemberRoleId,
      });
      setNewMemberUserId("");
      await refreshMembers();
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsAddingMember(false);
    }
  }

  async function handleRoleChange(userId: string, roleId: string) {
    try {
      await updateProjectMemberRole(projectId, userId, roleId);
      await refreshMembers();
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  async function handleRemoveMember(userId: string) {
    try {
      await removeProjectMember(projectId, userId);
      await refreshMembers();
      toast.success(t("common.removedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  const memberUserIds = new Set(members.map((m) => m.userId));
  const addableOrgMembers = (orgMembers ?? []).filter((m) => !memberUserIds.has(m.userId));
  const latestProgress = progress.length > 0 ? progress[progress.length - 1].percent : null;
  const isLocated = project.latitude !== null && project.longitude !== null;

  const observationsSummary = summarizeObservations(
    observations,
    classifications.map((c) => ({ ...c, label: translateClassificationLabel(c, t) })),
    t("observations.noClassification"),
    t("projectDetail.otherClassification"),
  );
  const checkReportsSummary = summarizeCheckReports(checkReports);
  const minutesSummary = summarizeMinutes(minutes);
  const totalChecked = checkReportsSummary.passed + checkReportsSummary.failed;
  const complianceRate = totalChecked > 0 ? Math.round((checkReportsSummary.passed / totalChecked) * 100) : null;
  const complianceTone =
    complianceRate === null ? "neutral" : complianceRate >= 80 ? "success" : complianceRate >= 50 ? "warning" : "danger";

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("projectDetail.members")} value={String(members.length)} icon={Users} tone="neutral" />
        <StatCard
          label={t("projectDetail.investmentAmount")}
          value={project.investmentAmount === null ? "—" : numberFormat.format(project.investmentAmount)}
          icon={Building2}
          tone="primary"
        />
        <StatCard
          label={t("projectDetail.surfaceArea")}
          value={project.surfaceArea === null ? "—" : `${numberFormat.format(project.surfaceArea)} m²`}
          icon={Ruler}
          tone="warning"
        />
        <StatCard
          label={t("projectDetail.latestProgress")}
          value={latestProgress === null ? "—" : `${latestProgress}%`}
          icon={TrendingUp}
          tone="success"
        />
      </div>

      {/* Progress first and wider — the primary KPI a reviewer opens this
          page to check; the map is a supporting visualization, the same
          2fr/1fr split and reasoning the dashboard's table/map row uses. */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-border bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <TrendingUp className="h-4 w-4" strokeWidth={2} />
            {t("projectDetail.progress")}
          </h2>
          {progress.length > 0 ? (
            <div className="mt-3">
              <ProjectProgressChart snapshots={progress} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">{t("projectDetail.noProgressYet")}</p>
          )}
          {canLogProgress && (
            <form onSubmit={(e) => void handleLogProgress(e)} className="mt-4 flex items-end gap-2">
              <label className="text-sm">
                <span className="font-medium text-fg">{t("projectDetail.recordedOn")}</span>
                <input
                  type="date"
                  value={progressDate}
                  onChange={(e) => setProgressDate(e.target.value)}
                  className="mt-1 block rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="text-sm">
                <span className="font-medium text-fg">{t("projectDetail.percentComplete")}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={progressPercent}
                  onChange={(e) => setProgressPercent(e.target.value)}
                  className="mt-1 block w-24 rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <Button type="submit" disabled={isLoggingProgress || progressPercent.trim() === ""}>
                {t("projectDetail.logProgress")}
              </Button>
            </form>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
            <MapPin className="h-4 w-4" strokeWidth={2} />
            {t("projectDetail.location")}
          </h2>
          {isLocated ? (
            <>
              <div className="mt-3">
                <ProjectsMap orgId={orgId} projects={[project]} />
              </div>
              {project.locationRecordedAt !== null && (
                <p className="mt-2 text-xs text-muted">
                  {t("projectDetail.locationConfirmedAt", {
                    date: formatDateTime(project.locationRecordedAt, timezone, i18n.language),
                  })}
                </p>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">{t("projectDetail.locationNotConfirmed")}</p>
          )}
          <p className="mt-2 text-xs text-muted">{t("projectDetail.locationReadOnlyHint")}</p>
        </div>
      </div>

      {/* Field activity: what people are actually reporting on-site,
          distinct from the physical/financial KPIs above — observations
          (open issues, by classification), checklist compliance, and
          minutes, the same three sources each have their own list route. */}
      <div className="mt-6">
        <h2 className="text-lg font-semibold text-fg">{t("projectDetail.fieldActivity")}</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label={t("projectDetail.openObservations")}
            value={String(observationsSummary.open)}
            icon={AlertCircle}
            tone={observationsSummary.open > 0 ? "warning" : "success"}
          />
          <StatCard
            label={t("projectDetail.checklistCompliance")}
            value={complianceRate === null ? "—" : `${complianceRate}%`}
            icon={ClipboardCheck}
            tone={complianceTone}
          />
          <StatCard
            label={t("projectDetail.minutesFinished")}
            value={`${minutesSummary.finished} / ${minutesSummary.total}`}
            icon={FileText}
            tone="neutral"
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-border bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
              <ListChecks className="h-4 w-4" strokeWidth={2} />
              {t("projectDetail.observationsByClassification")}
            </h3>
            {observationsSummary.byClassification.length > 0 ? (
              <div className="mt-4">
                <ObservationClassificationBars rows={observationsSummary.byClassification} />
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">{t("observations.noObservationsYet")}</p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
              <ClipboardCheck className="h-4 w-4" strokeWidth={2} />
              {t("projectDetail.checklistComplianceBreakdown")}
            </h3>
            {checkReportsSummary.totalReports > 0 ? (
              <div className="mt-4">
                <ComplianceMeter
                  passed={checkReportsSummary.passed}
                  failed={checkReportsSummary.failed}
                  pending={checkReportsSummary.pending}
                  labels={{
                    passed: t("projectDetail.itemsPassed"),
                    failed: t("projectDetail.itemsFailed"),
                    pending: t("projectDetail.itemsPending"),
                  }}
                />
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">{t("checkReports.noReportsYet")}</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          <Settings className="h-4 w-4" strokeWidth={2} />
          {t("projectDetail.settings")}
        </h2>
        {canUpdateProject ? (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="mt-4 max-w-xl space-y-4">
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("common.name")}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isFinished} onChange={(e) => setIsFinished(e.target.checked)} />
              {t("projectDetail.finished")}
            </label>
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("projectDetail.category")}</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">{t("projectDetail.noCategory")}</option>
                {categories?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {translateCategoryLabel(c, t)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="border-t border-border pt-4">
            <p className="text-sm font-medium text-fg">{t("projectDetail.address")}</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label className="col-span-2 block text-sm">
                <span className="text-xs font-medium text-muted">{t("projectDetail.street")}</span>
                <input
                  value={address.street}
                  onChange={(e) => setAddress({ ...address, street: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{t("projectDetail.city")}</span>
                <input
                  value={address.city}
                  onChange={(e) => setAddress({ ...address, city: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{t("projectDetail.state")}</span>
                <input
                  value={address.state}
                  onChange={(e) => setAddress({ ...address, state: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{t("projectDetail.postalCode")}</span>
                <input
                  value={address.postalCode}
                  onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm">
                <span className="text-xs font-medium text-muted">{t("projectDetail.country")}</span>
                <input
                  value={address.country}
                  onChange={(e) => setAddress({ ...address, country: e.target.value })}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("projectDetail.investmentAmount")}</span>
              <input
                type="number"
                step="0.01"
                value={investmentAmount}
                onChange={(e) => setInvestmentAmount(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("projectDetail.surfaceArea")}</span>
              <input
                type="number"
                step="0.01"
                value={surfaceArea}
                onChange={(e) => setSurfaceArea(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("projectDetail.startedAt")}</span>
              <input
                type="date"
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("projectDetail.finishedAt")}</span>
              <input
                type="date"
                value={finishedAt}
                onChange={(e) => setFinishedAt(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
          </div>

          <div className="border-t border-border pt-4">
            <Button type="submit" disabled={isSaving}>
              {t("common.save")}
            </Button>
          </div>
        </form>
        ) : (
          <dl className="mt-4 max-w-xl space-y-2 text-sm">
            <div>
              <dt className="text-muted">{t("common.name")}</dt>
              <dd className="text-fg">{project.name}</dd>
            </div>
            <div>
              <dt className="text-muted">{t("projectDetail.category")}</dt>
              <dd className="text-fg">
                {(() => {
                  const category = categories?.find((c) => c.id === project.categoryId);
                  return category ? translateCategoryLabel(category, t) : t("projectDetail.noCategory");
                })()}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("projectDetail.finished")}</dt>
              <dd className="text-fg">{project.isFinished ? t("common.yes") : t("common.no")}</dd>
            </div>
          </dl>
        )}
        {canDeleteProject && (
          <div className="mt-4 flex justify-end border-t border-border pt-4">
            <Button type="button" variant="danger" onClick={() => setDeleteConfirmOpen(true)} disabled={isDeleting}>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
              {t("projectDetail.deleteProject")}
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={t("projectDetail.deleteProject")}
        description={t("projectDetail.confirmDeleteProject", { name: project.name })}
        confirmLabel={t("projectDetail.deleteProject")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => {
          setDeleteConfirmOpen(false);
          void handleDelete();
        }}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      <div className="mt-6 rounded-xl border border-border bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          <Users className="h-4 w-4" strokeWidth={2} />
          {t("projectDetail.members")}
        </h2>
        <ul className="mt-3 space-y-2">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-bg px-3 py-2">
              <div>
                <p className="text-sm font-medium text-fg">{member.name}</p>
                <p className="text-sm text-muted">{member.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {canManageTeam ? (
                  <>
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
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => setMemberPendingRemoval(member)}
                      disabled={members.length <= 1}
                      title={members.length <= 1 ? t("projectDetail.lastMemberCannotBeRemoved") : undefined}
                    >
                      <UserMinus className="h-3.5 w-3.5" strokeWidth={2} />
                      {t("common.remove")}
                    </Button>
                  </>
                ) : (
                  <Badge variant="neutral">{member.roleName}</Badge>
                )}
              </div>
            </li>
          ))}
          {members.length === 0 && <p className="text-sm text-muted">{t("projectDetail.noMembersYet")}</p>}
        </ul>

        {canManageTeam && addableOrgMembers.length > 0 && (
          <form onSubmit={(e) => void handleAddMember(e)} className="mt-4 flex items-end gap-2 border-t border-border pt-4">
            <label className="flex-1 text-sm">
              <span className="font-medium text-fg">{t("projectDetail.addMember")}</span>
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
            <label className="text-sm">
              <span className="font-medium text-fg">{t("common.role")}</span>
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
            <Button type="submit" disabled={isAddingMember || newMemberUserId === ""}>
              {t("projectDetail.add")}
            </Button>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={memberPendingRemoval !== null}
        title={t("common.remove")}
        description={t("projectDetail.confirmRemoveMember", { name: memberPendingRemoval?.name ?? "" })}
        confirmLabel={t("common.remove")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => {
          if (memberPendingRemoval === null) return;
          const userId = memberPendingRemoval.userId;
          setMemberPendingRemoval(null);
          void handleRemoveMember(userId);
        }}
        onCancel={() => setMemberPendingRemoval(null)}
      />
    </>
  );
}
