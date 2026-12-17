import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { createClassification, deleteClassification } from "../core/observations/classifications-api";
import { observationClassificationsQuery } from "../core/observations/queries";
import { deleteOrganization, updateOrganization } from "../core/organizations/organizations-api";
import { organizationQuery, organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-settings";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organization Settings — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [organization, classifications] = await Promise.all([
    queryClient.ensureQueryData(organizationQuery(params.orgId)),
    queryClient.ensureQueryData(observationClassificationsQuery(params.orgId)),
  ]);
  return { organization, classifications };
}

export default function OrgSettings({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { data: organization } = useQuery({
    ...organizationQuery(params.orgId),
    initialData: loaderData.organization,
  });
  const { data: classifications } = useQuery({
    ...observationClassificationsQuery(params.orgId),
    initialData: loaderData.classifications,
  });
  const navigate = useNavigate();
  const [name, setName] = useState(organization.name);
  const [taxId, setTaxId] = useState(organization.taxId);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isOwnList = classifications.some((c) => c.organizationId === params.orgId);
  const [newLabel, setNewLabel] = useState("");
  const [classificationError, setClassificationError] = useState<string | null>(null);
  const [isAddingClassification, setIsAddingClassification] = useState(false);
  const [deletingClassificationId, setDeletingClassificationId] = useState<string | null>(null);

  async function handleAddClassification(e: React.FormEvent) {
    e.preventDefault();
    setIsAddingClassification(true);
    setClassificationError(null);
    try {
      await createClassification(params.orgId, { label: newLabel, sortOrder: classifications.length + 1 });
      setNewLabel("");
      await queryClient.invalidateQueries({ queryKey: observationClassificationsQuery(params.orgId).queryKey });
    } catch (err: unknown) {
      setClassificationError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsAddingClassification(false);
    }
  }

  async function handleDeleteClassification(classificationId: string) {
    setDeletingClassificationId(classificationId);
    setClassificationError(null);
    try {
      await deleteClassification(classificationId);
      await queryClient.invalidateQueries({ queryKey: observationClassificationsQuery(params.orgId).queryKey });
    } catch (err: unknown) {
      setClassificationError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setDeletingClassificationId(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateOrganization(params.orgId, { name, taxId });
      await queryClient.invalidateQueries({ queryKey: organizationQuery(params.orgId).queryKey });
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteOrganization(params.orgId);
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      void navigate("/organizations", { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsDeleting(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${params.orgId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("orgSettings.title")}</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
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
          {t("orgSettings.taxId")}
          <input
            value={taxId}
            onChange={(e) => setTaxId(e.target.value)}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <button type="submit" disabled={isSaving} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          {t("common.save")}
        </button>
      </form>

      <div className="mt-8 border-t border-border pt-6">
        <h2 className="text-lg font-semibold text-fg">{t("orgSettings.classifications")}</h2>
        <p className="mt-1 max-w-lg text-sm text-muted">
          {isOwnList ? t("orgSettings.classificationsOwnHint") : t("orgSettings.classificationsPlatformHint")}
        </p>
        {classificationError !== null && <p className="mt-2 text-sm text-danger">{classificationError}</p>}

        <ul className="mt-3 max-w-sm space-y-2">
          {classifications.map((c) => (
            <li
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2"
            >
              <span className="flex items-center gap-2 text-sm text-fg">
                {c.label}
                {c.organizationId === null && <Badge variant="neutral">{t("checklists.platformBadge")}</Badge>}
              </span>
              {c.organizationId === params.orgId && (
                <button
                  type="button"
                  onClick={() => void handleDeleteClassification(c.id)}
                  disabled={deletingClassificationId === c.id}
                  className="text-xs text-danger underline disabled:opacity-50"
                >
                  {t("common.remove")}
                </button>
              )}
            </li>
          ))}
        </ul>

        <form onSubmit={(e) => void handleAddClassification(e)} className="mt-3 flex max-w-sm items-end gap-2">
          <label className="flex-1 text-sm">
            <span className="font-medium text-fg">{t("orgSettings.newClassificationLabel")}</span>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              required
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <Button type="submit" disabled={isAddingClassification}>
            {t("common.create")}
          </Button>
        </form>
      </div>

      <div className="mt-8 border-t border-border pt-4">
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isDeleting}
          className="text-danger underline disabled:opacity-50"
        >
          {t("orgSettings.deleteOrganization")}
        </button>
      </div>
    </div>
  );
}
