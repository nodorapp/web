import { queryOptions, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ListChecks,
  MapPin,
  Plus,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ObservationClassificationBars } from "../components/projects/ObservationClassificationBars";
import { ProjectsMap } from "../components/projects/ProjectsMap";
import { ComplianceMeter } from "../components/ui/ComplianceMeter";
import { StatCard } from "../components/ui/StatCard";
import { useToast } from "../components/ui/Toast";
import { AssetTypeProject, isAtLimit } from "../core/billing/billing-api";
import { entitlementsQuery } from "../core/billing/queries";
import { listCheckReports } from "../core/checklists/checkreports-api";
import { formatRelativeTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { listMinutes } from "../core/minutes/minutes-api";
import { translateClassificationLabel } from "../core/observations/classification-labels";
import { observationClassificationsQuery } from "../core/observations/queries";
import { listObservations } from "../core/observations/observations-api";
import { translateCategoryLabel } from "../core/projects/category-labels";
import { summarizeCheckReports, summarizeMinutes, summarizeObservations } from "../core/projects/kpis";
import { createProject, restoreProject } from "../core/projects/projects-api";
import { deletedProjectsQuery, projectCategoriesQuery, projectsQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-dashboard";

// Not fetched by clientLoader with the rest of the page (which would
// block first paint on an N-project fan-out): a project's own page
// already pays this cost for just itself, but the dashboard pays it for
// every project in the org at once, so it loads lazily, after `projects`
// resolves, behind its own loading state in the Field activity section
// only.
const orgFieldActivityQuery = (orgId: string, projectIds: string[]) =>
  queryOptions({
    queryKey: ["organizations", orgId, "field-activity", projectIds] as const,
    queryFn: async () => {
      const [observations, checkReports, minutes] = await Promise.all([
        Promise.all(projectIds.map((id) => listObservations(id))),
        Promise.all(projectIds.map((id) => listCheckReports(id))),
        Promise.all(projectIds.map((id) => listMinutes(id))),
      ]);
      return { observations: observations.flat(), checkReports: checkReports.flat(), minutes: minutes.flat() };
    },
  });

export function meta(_: Route.MetaArgs) {
  return [{ title: "Dashboard — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  return queryClient.ensureQueryData(projectsQuery(params.orgId));
}

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

function formatAmount(amount: number | null): string {
  return amount === null ? "—" : numberFormat.format(amount);
}

function formatArea(area: number | null): string {
  return area === null ? "—" : `${numberFormat.format(area)} m²`;
}

// The first screen a signed-in visit lands on (ADR-0040) — KPIs, a map of
// every project with a confirmed location, and the full projects table,
// replacing what used to be a bare link list.
export default function OrgDashboard({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const timezone = useTimezone();
  const orgId = params.orgId;
  const { data: projects } = useQuery({ ...projectsQuery(orgId), initialData: loaderData });
  const { data: categories } = useQuery(projectCategoriesQuery());
  const { data: entitlements } = useQuery(entitlementsQuery(orgId));
  const { data: deletedProjects } = useQuery(deletedProjectsQuery(orgId));
  const { data: classifications } = useQuery(observationClassificationsQuery(orgId));
  const projectIds = projects.map((p) => p.id);
  const { data: fieldActivity } = useQuery({
    ...orgFieldActivityQuery(orgId, projectIds),
    enabled: projectIds.length > 0,
  });
  const atProjectLimit = isAtLimit(entitlements, AssetTypeProject);
  const [isCreating, setIsCreating] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const toast = useToast();

  const total = projects.length;
  const finished = projects.filter((p) => p.isFinished).length;
  const active = total - finished;
  const located = projects.filter((p) => p.latitude !== null && p.longitude !== null).length;

  const observationsSummary = fieldActivity
    ? summarizeObservations(
        fieldActivity.observations,
        (classifications ?? []).map((c) => ({ ...c, label: translateClassificationLabel(c, t) })),
        t("observations.noClassification"),
        t("projectDetail.otherClassification"),
      )
    : null;
  const checkReportsSummary = fieldActivity ? summarizeCheckReports(fieldActivity.checkReports) : null;
  const minutesSummary = fieldActivity ? summarizeMinutes(fieldActivity.minutes) : null;
  const totalChecked = checkReportsSummary ? checkReportsSummary.passed + checkReportsSummary.failed : 0;
  const complianceRate = totalChecked > 0 && checkReportsSummary ? Math.round((checkReportsSummary.passed / totalChecked) * 100) : null;
  const complianceTone =
    complianceRate === null ? "neutral" : complianceRate >= 80 ? "success" : complianceRate >= 50 ? "warning" : "danger";

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      await createProject(orgId, { name, categoryId: categoryId === "" ? null : categoryId });
      setName("");
      setCategoryId("");
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRestore(projectId: string) {
    setRestoringId(projectId);
    try {
      await restoreProject(projectId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey }),
        queryClient.invalidateQueries({ queryKey: deletedProjectsQuery(orgId).queryKey }),
        queryClient.invalidateQueries({ queryKey: entitlementsQuery(orgId).queryKey }),
      ]);
      toast.success(t("dashboard.restoredSuccessfully"));
    } catch (err: unknown) {
      // Reactive-only for v1: the server is the only place that knows
      // whether the plan includes project_restore (402) or the 30-day
      // window has lapsed (410) — same pattern every other plan-gated
      // action here uses, rather than this page trying to predict it.
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{t("dashboard.title")}</h1>
          <p className="mt-0.5 text-sm text-muted">{t("dashboard.subtitle")}</p>
        </div>
        <Button onClick={() => setIsFormOpen((open) => !open)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("dashboard.newProject")}
        </Button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("dashboard.totalProjects")} value={String(total)} icon={Building2} tone="neutral" />
        <StatCard label={t("dashboard.active")} value={String(active)} icon={TrendingUp} tone="primary" />
        <StatCard label={t("dashboard.finished")} value={String(finished)} icon={CheckCircle2} tone="success" />
        <StatCard label={t("dashboard.onMap")} value={`${located} / ${total}`} icon={MapPin} tone="warning" />
      </div>

      {/* Table first in markup so it stacks above the map on narrow
          screens too — it's the primary, actionable content, the map is
          a supporting visualization. From `lg` up they sit side by side
          (table 2fr / map 1fr) so KPIs, the table's top rows, and the
          map are all visible without scrolling the page; each panel
          scrolls internally past a capped height instead. */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-fg">{t("dashboard.projects")}</h2>

          {isFormOpen && (
            <div className="mt-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
              {atProjectLimit && (
                <p className="mb-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
                  {t("dashboard.projectLimitReached")}{" "}
                  <Link to={`/orgs/${orgId}/billing`} className="underline">
                    {t("common.upgradePlan")}
                  </Link>
                </p>
              )}
              <form onSubmit={(e) => void handleCreate(e)} className="flex items-end gap-3">
                <label className="flex-1 text-sm">
                  <span className="font-medium text-fg">{t("dashboard.projectName")}</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoFocus
                    className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </label>
                <label className="text-sm">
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
                <Button type="submit" disabled={isCreating || atProjectLimit}>
                  {t("common.create")}
                </Button>
                <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
                  {t("common.cancel")}
                </Button>
              </form>
            </div>
          )}

          <div className="mt-3 max-h-[24rem] overflow-y-auto rounded-xl border border-border bg-surface shadow-sm">
            {projects.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">{t("dashboard.noProjectsYet")}</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-medium">{t("dashboard.columns.name")}</th>
                    <th className="px-4 py-3 font-medium">{t("dashboard.columns.status")}</th>
                    <th className="px-4 py-3 font-medium">{t("dashboard.columns.investment")}</th>
                    <th className="px-4 py-3 font-medium">{t("dashboard.columns.surfaceArea")}</th>
                    <th className="px-4 py-3 font-medium">{t("dashboard.columns.location")}</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.id} className="border-b border-border last:border-0 hover:bg-bg">
                      <td className="px-4 py-3">
                        <Link
                          to={`/orgs/${orgId}/projects/${project.id}`}
                          className="font-medium text-fg hover:text-primary"
                        >
                          {project.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        {project.isFinished ? (
                          <Badge variant="success">{t("dashboard.finished")}</Badge>
                        ) : (
                          <Badge variant="primary">{t("dashboard.active")}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">{formatAmount(project.investmentAmount)}</td>
                      <td className="px-4 py-3 text-muted">{formatArea(project.surfaceArea)}</td>
                      <td className="px-4 py-3">
                        {project.latitude !== null && project.longitude !== null ? (
                          <MapPin className="h-4 w-4 text-success" strokeWidth={2} />
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-fg">{t("dashboard.projectLocations")}</h2>
          <div className="mt-3">
            <ProjectsMap orgId={orgId} projects={projects} />
          </div>
        </div>
      </div>

      {total > 0 && (
        <div className="mt-6">
          <h2 className="text-lg font-semibold text-fg">{t("projectDetail.fieldActivity")}</h2>
          {fieldActivity === undefined ? (
            <p className="mt-3 text-sm text-muted">{t("common.loading")}</p>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard
                  label={t("projectDetail.openObservations")}
                  value={String(observationsSummary?.open ?? 0)}
                  icon={AlertCircle}
                  tone={(observationsSummary?.open ?? 0) > 0 ? "warning" : "success"}
                />
                <StatCard
                  label={t("projectDetail.checklistCompliance")}
                  value={complianceRate === null ? "—" : `${complianceRate}%`}
                  icon={ClipboardCheck}
                  tone={complianceTone}
                />
                <StatCard
                  label={t("projectDetail.minutesFinished")}
                  value={`${minutesSummary?.finished ?? 0} / ${minutesSummary?.total ?? 0}`}
                  icon={Building2}
                  tone="neutral"
                />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-xl border border-border bg-surface p-4 shadow-sm">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
                    <ListChecks className="h-4 w-4" strokeWidth={2} />
                    {t("projectDetail.observationsByClassification")}
                  </h3>
                  {observationsSummary !== null && observationsSummary.byClassification.length > 0 ? (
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
                  {checkReportsSummary !== null && checkReportsSummary.totalReports > 0 ? (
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
            </>
          )}
        </div>
      )}

      {/* Visible to every plan, not just Pro/Business — seeing "2 deleted
          projects, restore is a Pro feature" is itself part of what sells
          the upgrade, so this section isn't hidden from Free. */}
      {deletedProjects !== undefined && deletedProjects.length > 0 && (
        <div className="mt-6">
          <h2 className="text-lg font-semibold text-fg">{t("dashboard.deletedProjects")}</h2>
          <p className="mt-0.5 text-sm text-muted">{t("dashboard.deletedProjectsHint")}</p>
          <div className="mt-3 rounded-xl border border-border bg-surface shadow-sm">
            <ul className="divide-y divide-border">
              {deletedProjects.map((project) => (
                <li key={project.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-medium text-fg">{project.name}</p>
                    <p className="text-sm text-muted">
                      {project.deletedAt !== null &&
                        t("dashboard.deletedOn", {
                          time: formatRelativeTime(project.deletedAt, timezone, i18n.language),
                        })}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={restoringId === project.id}
                    onClick={() => void handleRestore(project.id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                    {t("dashboard.restoreProject")}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
