import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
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
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsArchiving(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/checklists`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{template.name}</h1>
      {template.isMaster && <p className="text-sm text-muted">{t("checklists.platformTemplateReadOnly")}</p>}
      {error !== null && <p className="text-danger">{error}</p>}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
        <label className="block">
          {t("common.name")}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={!isEditable}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg"
          />
        </label>
        <label className="block">
          {t("checklists.norm")}
          <input
            value={norm}
            onChange={(e) => setNorm(e.target.value)}
            disabled={!isEditable}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg"
          />
        </label>
        <label className="block">
          {t("checklists.items")}
          <textarea
            value={itemsText}
            onChange={(e) => setItemsText(e.target.value)}
            rows={8}
            disabled={!isEditable}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg"
          />
        </label>
        {isEditable && (
          <button type="submit" disabled={isSaving} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
            {t("checklists.saveNewVersion")}
          </button>
        )}
      </form>

      {isEditable && (
        <button
          type="button"
          onClick={() => void handleArchive()}
          disabled={isArchiving}
          className="mt-4 text-danger underline disabled:opacity-50"
        >
          {t("checklists.archiveTemplate")}
        </button>
      )}
    </div>
  );
}
