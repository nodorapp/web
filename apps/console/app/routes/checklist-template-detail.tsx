import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { checklistTemplateQuery, checklistTemplatesQuery } from "../core/checklists/queries";
import { archiveTemplate, updateTemplate } from "../core/checklists/templates-api";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checklist-template-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Checklist template — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(checklistTemplateQuery(params.templateId));
}

export default function ChecklistTemplateDetail({ params, loaderData }: Route.ComponentProps) {
  const { orgId, templateId } = params;
  const { data: template } = useQuery({ ...checklistTemplateQuery(templateId), initialData: loaderData });
  const navigate = useNavigate();

  const isEditable = !template.isMaster;
  const [name, setName] = useState(template.name);
  const [norm, setNorm] = useState(template.norm);
  const [itemsText, setItemsText] = useState(template.items.join("\n"));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const items = itemsText.split("\n").map((line) => line.trim()).filter((line) => line !== "");
      // Edits create a new version with a new id (ADR-0027) — this one
      // becomes not-current, so move on to the version just created.
      const updated = await updateTemplate(templateId, { name, norm, items });
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
      void navigate(`/orgs/${orgId}/checklists/${updated.id}`, { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setIsSaving(false);
    }
  }

  async function handleArchive() {
    setIsArchiving(true);
    setError(null);
    try {
      await archiveTemplate(templateId);
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
      void navigate(`/orgs/${orgId}/checklists`, { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setIsArchiving(false);
    }
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}/checklists`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">{template.name}</h1>
      {template.isMaster && <p className="text-sm text-slate-500">Platform template — read-only.</p>}
      {error !== null && <p className="text-red-600">{error}</p>}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
        <label className="block">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={!isEditable}
            className="mt-1 block w-full rounded border px-2 py-1 disabled:bg-slate-100"
          />
        </label>
        <label className="block">
          Norm
          <input
            value={norm}
            onChange={(e) => setNorm(e.target.value)}
            disabled={!isEditable}
            className="mt-1 block w-full rounded border px-2 py-1 disabled:bg-slate-100"
          />
        </label>
        <label className="block">
          Items (one per line)
          <textarea
            value={itemsText}
            onChange={(e) => setItemsText(e.target.value)}
            rows={8}
            disabled={!isEditable}
            className="mt-1 block w-full rounded border px-2 py-1 disabled:bg-slate-100"
          />
        </label>
        {isEditable && (
          <button type="submit" disabled={isSaving} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50">
            Save (new version)
          </button>
        )}
      </form>

      {isEditable && (
        <button
          type="button"
          onClick={() => void handleArchive()}
          disabled={isArchiving}
          className="mt-4 text-red-600 underline disabled:opacity-50"
        >
          Archive template
        </button>
      )}
    </main>
  );
}
