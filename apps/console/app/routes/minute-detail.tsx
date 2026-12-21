import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, Download, FileDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import {
  createMinuteVersion,
  exportMinutePDF,
  finishMinute,
  signMinute,
} from "../core/minutes/minutes-api";
import { minuteQuery, minutesQuery } from "../core/minutes/queries";
import { useJobPdfExport } from "../core/jobs/useJobPdfExport";
import { queryClient } from "../core/query-client";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { MinutePointsEditor, type MinutePointInput } from "../components/minutes/MinutePointsEditor";
import type { Route } from "./+types/minute-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Minute — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(minuteQuery(params.minuteId));
}

export default function MinuteDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId, minuteId } = params;
  const { data: minute } = useQuery({ ...minuteQuery(minuteId), initialData: loaderData });
  const navigate = useNavigate();

  const [topic, setTopic] = useState(minute.topic);
  const [points, setPoints] = useState<MinutePointInput[]>(minute.points);
  const toast = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const { isExporting, isPolling: isExportPolling, downloadUrl, exportPdf } = useJobPdfExport(
    () => exportMinutePDF(minuteId),
    (message) => toast.error(message || t("minutes.exportFailed")),
  );

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: minuteQuery(minuteId).queryKey });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const trimmedPoints = points
        .map((p) => ({ point: p.point.trim(), conclusion: p.conclusion.trim() }))
        .filter((p) => p.point !== "");
      // Edits create the minute's next version (ADR-0027) — this one
      // becomes not-current, so move on to the version just created.
      const updated = await createMinuteVersion(minuteId, { topic, points: trimmedPoints });
      await queryClient.invalidateQueries({ queryKey: minutesQuery(projectId).queryKey });
      toast.success(t("common.savedSuccessfully"));
      void navigate(`/orgs/${orgId}/projects/${projectId}/minutes/${updated.id}`, { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsSaving(false);
    }
  }

  async function handleFinish() {
    setIsFinishing(true);
    try {
      await finishMinute(minuteId);
      await refresh();
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsFinishing(false);
    }
  }

  async function handleSign() {
    setIsSigning(true);
    try {
      await signMinute(minuteId);
      await refresh();
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSigning(false);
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
        to={`/orgs/${orgId}/projects/${projectId}/minutes`}
        className="text-sm text-muted underline hover:text-fg"
      >
        &larr; {t("projectDetail.minutes")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">{minute.topic}</h1>
        <Badge variant="neutral">v{minute.version}</Badge>
        <Badge variant={minute.isFinished ? "success" : "primary"}>
          {minute.isFinished ? t("minutes.finished") : t("minutes.draft")}
        </Badge>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="mt-6 max-w-lg space-y-4">
        <label className="block text-sm">
          <span className="font-medium text-fg">{t("minutes.topic")}</span>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>

        <div className="text-sm">
          <span className="font-medium text-fg">{t("minutes.points")}</span>
          <div className="mt-1">
            <MinutePointsEditor points={points} onChange={setPoints} />
          </div>
        </div>

        <Button type="submit" disabled={isSaving}>
          {t("minutes.saveNewVersion")}
        </Button>
      </form>

      <h2 className="mt-8 text-lg font-semibold text-fg">
        {t("minutes.participants")} ({minute.participants.length})
      </h2>
      {minute.participants.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted">
          {t("minutes.noParticipantsYet")}
        </p>
      ) : (
        <ul className="mt-2 max-w-lg space-y-2">
          {minute.participants.map((p) => (
            <li
              key={p.userId}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2"
            >
              <span className="min-w-0 truncate text-fg">
                {p.name} <span className="text-muted">({p.email})</span>
              </span>
              <span
                className={`flex shrink-0 items-center gap-1.5 text-sm ${p.signed ? "text-success" : "text-muted"}`}
              >
                {p.signed ? (
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                ) : (
                  <Circle className="h-4 w-4" strokeWidth={2} />
                )}
                {p.signed ? t("minutes.signed") : t("minutes.notSigned")}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {!minute.isFinished && (
          <Button type="button" variant="secondary" onClick={() => void handleFinish()} disabled={isFinishing}>
            {t("minutes.finishMinute")}
          </Button>
        )}
        <Button type="button" onClick={() => void handleSign()} disabled={isSigning}>
          <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
          {t("minutes.signAsMyself")}
        </Button>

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
            {t("minutes.downloadPdf")}
          </a>
        ) : (
          <Button
            variant="secondary"
            type="button"
            onClick={() => void handleExportPDF()}
            disabled={isExporting || isExportPolling}
          >
            <FileDown className="h-4 w-4" strokeWidth={2} />
            {isExporting || isExportPolling ? t("minutes.exporting") : t("minutes.exportPdf")}
          </Button>
        )}
      </div>
    </>
  );
}
