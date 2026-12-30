import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ClipboardList, Globe2, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ChecklistItemsEditor } from "../components/checklists/ChecklistItemsEditor";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { checklistTemplatesQuery } from "../core/checklists/queries";
import { createTemplate } from "../core/checklists/templates-api";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { meQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checklist-templates-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Checklists — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [templates, me] = await Promise.all([
    queryClient.ensureQueryData(checklistTemplatesQuery(params.orgId)),
    queryClient.ensureQueryData(meQuery()),
  ]);
  return { templates, me };
}

export default function ChecklistTemplatesList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const orgId = params.orgId;
  const { data: templates } = useQuery({ ...checklistTemplatesQuery(orgId), initialData: loaderData.templates });
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });
  const isPlatformAdmin = me.isPlatformAdmin;

  const ownTemplates = templates.filter((template) => !template.isMaster);
  const masterTemplates = templates.filter((template) => template.isMaster);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [norm, setNorm] = useState("");
  const [items, setItems] = useState<string[]>([""]);
  const [asPlatformTemplate, setAsPlatformTemplate] = useState(false);
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      const trimmedItems = items.map((item) => item.trim()).filter((item) => item !== "");
      await createTemplate(asPlatformTemplate ? null : orgId, { name, norm, items: trimmedItems });
      setName("");
      setNorm("");
      setItems([""]);
      setAsPlatformTemplate(false);
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ClipboardList className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{t("checklists.title")}</h1>
            <p className="text-sm text-muted">{t("checklists.description")}</p>
          </div>
        </div>
        <Button onClick={() => setIsFormOpen((open) => !open)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("checklists.newTemplate")}
        </Button>
      </div>

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-6 max-w-lg space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("common.name")}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("checklists.normOptional")}</span>
            <input
              value={norm}
              onChange={(e) => setNorm(e.target.value)}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <div className="text-sm">
            <span className="font-medium text-fg">{t("checklists.items")}</span>
            <div className="mt-1">
              <ChecklistItemsEditor items={items} onChange={setItems} />
            </div>
          </div>
          {isPlatformAdmin && (
            <label className="flex items-center gap-2 text-sm text-fg">
              <input
                type="checkbox"
                checked={asPlatformTemplate}
                onChange={(e) => setAsPlatformTemplate(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary/20"
              />
              {t("checklists.createAsPlatformTemplate")}
            </label>
          )}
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

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("checklists.yourTemplates")}</h2>
      {ownTemplates.length === 0 ? (
        <p className="mt-3 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("checklists.noTemplatesYet")}
        </p>
      ) : (
        <ul className="mt-3 max-w-lg space-y-2">
          {ownTemplates.map((template) => (
            <li key={template.id}>
              <Link
                to={`/orgs/${orgId}/checklists/${template.id}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
              >
                <ClipboardList className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">{template.name}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                    {t("checklists.itemCount", { count: template.itemCount })}
                    {template.norm !== "" && <Badge variant="neutral">{template.norm}</Badge>}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {masterTemplates.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold text-fg">{t("checklists.platformTemplates")}</h2>
          <p className="mt-0.5 text-sm text-muted">{t("checklists.platformTemplatesHint")}</p>
          <ul className="mt-3 max-w-lg space-y-2">
            {masterTemplates.map((template) => (
              <li key={template.id}>
                <Link
                  to={`/orgs/${orgId}/checklists/${template.id}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
                >
                  <Globe2 className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-fg">{template.name}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                      {t("checklists.itemCount", { count: template.itemCount })}
                      {template.norm !== "" && <Badge variant="neutral">{template.norm}</Badge>}
                    </span>
                  </span>
                  <Badge variant="primary">{t("checklists.platformBadge")}</Badge>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
