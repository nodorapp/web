import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { checklistTemplatesQuery } from "../core/checklists/queries";
import { createTemplate } from "../core/checklists/templates-api";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checklist-templates-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Checklists — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(checklistTemplatesQuery(params.orgId));
}

export default function ChecklistTemplatesList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const orgId = params.orgId;
  const { data: templates } = useQuery({ ...checklistTemplatesQuery(orgId), initialData: loaderData });

  const ownTemplates = templates.filter((template) => !template.isMaster);
  const masterTemplates = templates.filter((template) => template.isMaster);

  const [name, setName] = useState("");
  const [norm, setNorm] = useState("");
  const [itemsText, setItemsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      const items = itemsText.split("\n").map((line) => line.trim()).filter((line) => line !== "");
      await createTemplate(orgId, { name, norm, items });
      setName("");
      setNorm("");
      setItemsText("");
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("checklists.title")}</h1>
      <p className="text-muted">{t("checklists.description")}</p>
      {error !== null && <p className="text-danger">{error}</p>}

      <h2 className="mt-6 text-lg font-semibold text-fg">{t("checklists.yourTemplates")}</h2>
      <ul className="mt-2 max-w-lg space-y-2">
        {ownTemplates.map((template) => (
          <li key={template.id} className="rounded-lg border border-border bg-surface px-3 py-2">
            <Link to={`/orgs/${orgId}/checklists/${template.id}`} className="underline">
              {template.name}
            </Link>
            {template.norm !== "" && <span className="ml-2 text-sm text-muted">({template.norm})</span>}
          </li>
        ))}
        {ownTemplates.length === 0 && <p className="text-muted">{t("checklists.noTemplatesYet")}</p>}
      </ul>

      {masterTemplates.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold text-fg">{t("checklists.platformTemplates")}</h2>
          <p className="text-sm text-muted">{t("checklists.platformTemplatesHint")}</p>
          <ul className="mt-2 max-w-lg space-y-2">
            {masterTemplates.map((template) => (
              <li key={template.id} className="rounded-lg border border-border bg-surface px-3 py-2">
                {template.name}
                {template.norm !== "" && <span className="ml-2 text-sm text-muted">({template.norm})</span>}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("checklists.newTemplate")}</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 max-w-sm space-y-3">
        <label className="block">
          {t("common.name")}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="block">
          {t("checklists.normOptional")}
          <input
            value={norm}
            onChange={(e) => setNorm(e.target.value)}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="block">
          {t("checklists.items")}
          <textarea
            value={itemsText}
            onChange={(e) => setItemsText(e.target.value)}
            rows={5}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <button type="submit" disabled={isCreating} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          {t("common.create")}
        </button>
      </form>
    </div>
  );
}
