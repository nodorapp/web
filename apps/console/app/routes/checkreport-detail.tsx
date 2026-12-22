import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Download, FileDown, XCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ListRowCard } from "../components/ui/ListRowCard";
import { useToast } from "../components/ui/Toast";
import {
  exportCheckReportPDF,
  fillCheckReportItem,
  finishCheckReport,
} from "../core/checklists/checkreports-api";
import { checkReportQuery, checkReportsQuery } from "../core/checklists/queries";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { useJobPdfExport } from "../core/jobs/useJobPdfExport";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checkreport-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Check report — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(checkReportQuery(params.checkReportId));
}

export default function CheckReportDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId, checkReportId } = params;
  const { data: report } = useQuery({ ...checkReportQuery(checkReportId), initialData: loaderData });

  const toast = useToast();
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const { isExporting, isPolling: isExportPolling, downloadUrl, exportPdf } = useJobPdfExport(
    () => exportCheckReportPDF(checkReportId),
    (message) => toast.error(message || t("checkReports.exportFailed")),
  );

  // Per-item autosave, triggered on every checkbox/comment change — no
  // success toast here, since one would fire for every single item and
  // quickly become noise; the row's own saving state is feedback enough.
  async function handleFill(itemId: string, passes: boolean | null, comment: string) {
    setSavingItemId(itemId);
    try {
      await fillCheckReportItem(checkReportId, itemId, { passes, comment });
      await queryClient.invalidateQueries({ queryKey: checkReportQuery(checkReportId).queryKey });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleFinish() {
    setIsFinishing(true);
    try {
      await finishCheckReport(checkReportId);
      await queryClient.invalidateQueries({ queryKey: checkReportQuery(checkReportId).queryKey });
      await queryClient.invalidateQueries({ queryKey: checkReportsQuery(projectId).queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsFinishing(false);
    }
  }

  async function handleExportPDF() {
    try {
      await exportPdf();
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  return (
    <>
      <Link
        to={`/orgs/${orgId}/projects/${projectId}/checkreports`}
        className="text-sm text-muted underline hover:text-fg"
      >
        &larr; {t("projectDetail.checkReports")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">
          {report.location !== "" ? report.location : t("checkReports.untitled")}
        </h1>
        <Badge variant="neutral">v{report.version}</Badge>
        {/* Finished shows compliance (passed/total) — "Finished" alone
            would read as "everything's fine," which isn't true when an
            item failed. In progress shows status only; the line below
            already covers how much has been reviewed, and an issues
            badge covers any failure already recorded. */}
        <Badge variant={report.isFinished ? (report.passedCount < report.itemCount ? "danger" : "success") : "primary"}>
          {report.isFinished
            ? t("checkReports.passedCount", { passed: report.passedCount, total: report.itemCount })
            : t("checkReports.inProgress")}
        </Badge>
        {!report.isFinished && report.checkedCount - report.passedCount > 0 && (
          <Badge variant="danger">
            {t("checkReports.issuesCount", { count: report.checkedCount - report.passedCount })}
          </Badge>
        )}
      </div>
      {report.itemCount > 0 && (
        <p className="mt-1 text-sm text-muted">
          {t("checkReports.itemsChecked", { checked: report.checkedCount, total: report.itemCount })}
        </p>
      )}

      <ul className="mt-4 max-w-lg space-y-3">
        {report.items.map((item) => (
          <ListRowCard key={item.id}>
            <p className="font-medium text-fg">{item.concept}</p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleFill(item.id, true, item.comment)}
                disabled={report.isFinished || savingItemId === item.id}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                  item.passes === true
                    ? "bg-success/15 text-success"
                    : "border border-border text-muted hover:bg-bg hover:text-fg"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                {t("checkReports.pass")}
              </button>
              <button
                type="button"
                onClick={() => void handleFill(item.id, false, item.comment)}
                disabled={report.isFinished || savingItemId === item.id}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                  item.passes === false
                    ? "bg-danger/15 text-danger"
                    : "border border-border text-muted hover:bg-bg hover:text-fg"
                }`}
              >
                <XCircle className="h-4 w-4" strokeWidth={2} />
                {t("checkReports.fail")}
              </button>
            </div>
            <textarea
              defaultValue={item.comment}
              placeholder={t("checkReports.comment")}
              disabled={report.isFinished}
              rows={2}
              onBlur={(e) => {
                if (e.target.value !== item.comment) void handleFill(item.id, item.passes, e.target.value);
              }}
              className="mt-2 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </ListRowCard>
        ))}
        {report.items.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted">
            {t("checkReports.noItems")}
          </p>
        )}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!report.isFinished && (
          <Button type="button" onClick={() => void handleFinish()} disabled={isFinishing}>
            <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
            {t("checkReports.finishCheckReport")}
          </Button>
        )}

        {downloadUrl !== null ? (
          // Only reached if useJobPdfExport's own pre-opened tab somehow
          // couldn't be opened — the normal path redirects that tab
          // directly once the job completes, with no second click needed.
          <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-fg transition-colors hover:bg-bg"
          >
            <Download className="h-4 w-4" strokeWidth={2} />
            {t("checkReports.downloadPdf")}
          </a>
        ) : (
          <Button
            variant="secondary"
            type="button"
            onClick={() => void handleExportPDF()}
            disabled={isExporting || isExportPolling}
          >
            <FileDown className="h-4 w-4" strokeWidth={2} />
            {isExporting || isExportPolling ? t("checkReports.exporting") : t("checkReports.exportPdf")}
          </Button>
        )}
      </div>
    </>
  );
}
