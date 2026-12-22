import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ClipboardCheck, MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { ExportPdfButton } from "../components/jobs/ExportPdfButton";
import { requireAuth } from "../core/auth/guards";
import { createCheckReport, exportCheckReportPDF } from "../core/checklists/checkreports-api";
import { checkReportsQuery, checklistTemplatesQuery } from "../core/checklists/queries";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checkreports-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Check reports — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [checkReports, templates] = await Promise.all([
    queryClient.ensureQueryData(checkReportsQuery(params.projectId)),
    queryClient.ensureQueryData(checklistTemplatesQuery(params.orgId)),
  ]);
  return { checkReports, templates };
}

export default function CheckReportsList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: checkReports } = useQuery({ ...checkReportsQuery(projectId), initialData: loaderData.checkReports });
  const { data: templates } = useQuery({ ...checklistTemplatesQuery(orgId), initialData: loaderData.templates });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [location, setLocation] = useState("");
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (templateId === "") return;
    setIsCreating(true);
    try {
      await createCheckReport(projectId, { checklistTemplateId: templateId, location });
      setLocation("");
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: checkReportsQuery(projectId).queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  function templateName(id: string) {
    return templates.find((tmpl) => tmpl.id === id)?.name ?? id;
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted">{t("checkReports.description")}</p>
        {templates.length > 0 && (
          <Button type="button" onClick={() => setIsFormOpen((open) => !open)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t("checkReports.newCheckReport")}
          </Button>
        )}
      </div>

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-4 max-w-sm space-y-3 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("checkReports.template")}</span>
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {templates.map((tmpl) => (
                <option key={tmpl.id} value={tmpl.id}>
                  {tmpl.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("checkReports.location")}</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={isCreating}>
              {t("common.create")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}

      {checkReports.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("checkReports.noReportsYet")}
        </p>
      ) : (
        <ul className="mt-4 max-w-lg space-y-2">
          {checkReports.map((report) => (
            <li
              key={report.id}
              className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
            >
              <Link
                to={`/orgs/${orgId}/projects/${projectId}/checkreports/${report.id}`}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium text-fg">{templateName(report.checklistTemplateId)}</span>
                    <Badge variant="neutral">v{report.version}</Badge>
                  </span>
                  {report.location !== "" && (
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                      <MapPin className="h-3 w-3" strokeWidth={2} />
                      {report.location}
                    </span>
                  )}
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  {/* Finished shows compliance (passed/total) — the question a
                      finished report answers. In progress shows how much has
                      been reviewed, not compliance, since not everything has
                      a pass/fail yet; any failure already recorded still
                      gets its own "issues" badge so it isn't hidden until
                      the report is finished. */}
                  <Badge variant={report.isFinished ? (report.passedCount < report.itemCount ? "danger" : "success") : "primary"}>
                    {report.isFinished ? (
                      t("checkReports.passedCount", { passed: report.passedCount, total: report.itemCount })
                    ) : (
                      t("checkReports.progress", { checked: report.checkedCount, total: report.itemCount })
                    )}
                  </Badge>
                  {!report.isFinished && report.checkedCount - report.passedCount > 0 && (
                    <Badge variant="danger">
                      {t("checkReports.issuesCount", { count: report.checkedCount - report.passedCount })}
                    </Badge>
                  )}
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
              </Link>
              <ExportPdfButton
                exportFn={() => exportCheckReportPDF(report.id)}
                exportLabel={t("checkReports.exportPdf")}
                exportingLabel={t("checkReports.exporting")}
                downloadLabel={t("checkReports.downloadPdf")}
                errorFallback={t("checkReports.exportFailed")}
              />
            </li>
          ))}
        </ul>
      )}

      {templates.length === 0 && (
        <p className="mt-4 text-sm text-muted">
          {t("checkReports.noTemplatesAvailable")}{" "}
          <Link to={`/orgs/${orgId}/checklists`} className="underline">
            {t("checkReports.createOneFirst")}
          </Link>
          .
        </p>
      )}
    </>
  );
}
