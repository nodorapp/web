import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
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
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsCreating(false);
    }
  }

  function templateName(id: string) {
    return templates.find((t) => t.id === id)?.name ?? id;
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">Check reports</h1>
      <p className="text-slate-600">
        Each one is cloned from a checklist template at creation time — later edits to that
        template don't affect it.
      </p>
      {error !== null && <p className="text-red-600">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {checkReports.map((report) => (
          <li key={report.id} className="rounded border px-3 py-2">
            <Link to={`/orgs/${orgId}/projects/${projectId}/checkreports/${report.id}`} className="underline">
              {templateName(report.checklistTemplateId)}
              {report.location !== "" && ` — ${report.location}`}
            </Link>
            {report.isFinished && <span className="ml-2 text-sm text-slate-500">Finished</span>}
          </li>
        ))}
        {checkReports.length === 0 && <p className="text-slate-600">No check reports yet.</p>}
      </ul>

      {templates.length === 0 ? (
        <p className="mt-8 text-slate-600">
          No checklist templates available yet —{" "}
          <Link to={`/orgs/${orgId}/checklists`} className="underline">
            create one first
          </Link>
          .
        </p>
      ) : (
        <>
          <h2 className="mt-8 text-lg font-semibold">New check report</h2>
          <form onSubmit={(e) => void handleCreate(e)} className="mt-2 max-w-sm space-y-3">
            <label className="block">
              Template
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                className="mt-1 block w-full rounded border px-2 py-1"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Location
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 block w-full rounded border px-2 py-1"
              />
            </label>
            <button type="submit" disabled={isCreating} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50">
              Create
            </button>
          </form>
        </>
      )}
    </main>
  );
}
