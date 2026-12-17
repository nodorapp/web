import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { createCheckReport } from "../core/checklists/checkreports-api";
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

  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [location, setLocation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (templateId === "") return;
    setIsCreating(true);
    setError(null);
    try {
      await createCheckReport(projectId, { checklistTemplateId: templateId, location });
      setLocation("");
      await queryClient.invalidateQueries({ queryKey: checkReportsQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  function templateName(id: string) {
    return templates.find((tmpl) => tmpl.id === id)?.name ?? id;
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("checkReports.title")}</h1>
      <p className="text-muted">{t("checkReports.description")}</p>
      {error !== null && <p className="text-danger">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {checkReports.map((report) => (
          <li key={report.id} className="rounded-lg border border-border bg-surface px-3 py-2">
            <Link to={`/orgs/${orgId}/projects/${projectId}/checkreports/${report.id}`} className="underline">
              {templateName(report.checklistTemplateId)}
              {report.location !== "" && ` — ${report.location}`}
            </Link>
            {report.isFinished && <span className="ml-2 text-sm text-muted">{t("checkReports.finished")}</span>}
          </li>
        ))}
        {checkReports.length === 0 && <p className="text-muted">{t("checkReports.noReportsYet")}</p>}
      </ul>

      {templates.length === 0 ? (
        <p className="mt-8 text-muted">
          {t("checkReports.noTemplatesAvailable")}{" "}
          <Link to={`/orgs/${orgId}/checklists`} className="underline">
            {t("checkReports.createOneFirst")}
          </Link>
          .
        </p>
      ) : (
        <>
          <h2 className="mt-8 text-lg font-semibold text-fg">{t("checkReports.newCheckReport")}</h2>
          <form onSubmit={(e) => void handleCreate(e)} className="mt-2 max-w-sm space-y-3">
            <label className="block">
              {t("checkReports.template")}
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {templates.map((tmpl) => (
                  <option key={tmpl.id} value={tmpl.id}>
                    {tmpl.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              {t("checkReports.location")}
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <button type="submit" disabled={isCreating} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
              {t("common.create")}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
