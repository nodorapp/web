import { useQuery } from "@tanstack/react-query";
import { Archive, ClipboardList } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ChecklistItemsEditor } from "../components/checklists/ChecklistItemsEditor";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { checklistTemplateQuery, checklistTemplatesQuery } from "../core/checklists/queries";
import { archiveTemplate, updateTemplate } from "../core/checklists/templates-api";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { meQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checklist-template-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Checklist template — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [template, me] = await Promise.all([
    queryClient.ensureQueryData(checklistTemplateQuery(params.templateId)),
    queryClient.ensureQueryData(meQuery()),
  ]);
  return { template, me };
}

export default function ChecklistTemplateDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, templateId } = params;
  const { data: template } = useQuery({ ...checklistTemplateQuery(templateId), initialData: loaderData.template });
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });
  const navigate = useNavigate();

  // A platform admin can edit a master template (the API itself re-checks,
  // the same gate CreateTemplate/UpdateTemplate/ArchiveTemplate already
  // enforce for organization_id == nil) — everyone else only ever edits
  // their own organization's templates.
  const isEditable = !template.isMaster || me.isPlatformAdmin;
  const [name, setName] = useState(template.name);
  const [norm, setNorm] = useState(template.norm);
  const [items, setItems] = useState<string[]>(template.items.length > 0 ? template.items : [""]);
  const toast = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const trimmedItems = items.map((item) => item.trim()).filter((item) => item !== "");
      // Edits create a new version with a new id (ADR-0027) — this one
      // becomes not-current, so move on to the version just created.
      const updated = await updateTemplate(templateId, { name, norm, items: trimmedItems });
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
      toast.success(t("common.savedSuccessfully"));
      void navigate(`/orgs/${orgId}/checklists/${updated.id}`, { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsSaving(false);
    }
  }

  async function handleArchive() {
    setIsArchiving(true);
    try {
      await archiveTemplate(templateId);
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
      toast.success(t("common.savedSuccessfully"));
      void navigate(`/orgs/${orgId}/checklists`, { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsArchiving(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/checklists`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ClipboardList className="h-5 w-5" strokeWidth={2} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-fg">{template.name}</h1>
          <div className="mt-0.5 flex items-center gap-2">
            <Badge variant="neutral">v{template.version}</Badge>
            {template.isMaster && <Badge variant="primary">{t("checklists.platformBadge")}</Badge>}
          </div>
        </div>
      </div>
      {template.isMaster && !isEditable && (
        <p className="mt-2 text-sm text-muted">{t("checklists.platformTemplateReadOnly")}</p>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="mt-6 max-w-lg space-y-6">
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("common.name")}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={!isEditable}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("checklists.norm")}</span>
            <input
              value={norm}
              onChange={(e) => setNorm(e.target.value)}
              disabled={!isEditable}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg"
            />
          </label>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-fg">{t("checklists.items")}</span>
            <Badge variant="neutral">{t("checklists.itemCount", { count: items.length })}</Badge>
          </div>
          <div className="mt-3">
            <ChecklistItemsEditor items={items} onChange={setItems} disabled={!isEditable} />
          </div>
        </div>

        {isEditable && (
          <Button type="submit" disabled={isSaving}>
            {t("checklists.saveNewVersion")}
          </Button>
        )}
      </form>

      {isEditable && (
        <div className="mt-8 max-w-lg border-t border-border pt-4">
          <Button type="button" variant="danger" onClick={() => void handleArchive()} disabled={isArchiving}>
            <Archive className="h-4 w-4" strokeWidth={2} />
            {t("checklists.archiveTemplate")}
          </Button>
        </div>
      )}
    </div>
  );
}
