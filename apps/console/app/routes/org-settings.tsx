import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { deleteOrganization, updateOrganization } from "../core/organizations/organizations-api";
import { organizationQuery, organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-settings";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organization Settings — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(organizationQuery(params.orgId));
}

export default function OrgSettings({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { data: organization } = useQuery({
    ...organizationQuery(params.orgId),
    initialData: loaderData,
  });
  const navigate = useNavigate();
  const [name, setName] = useState(organization.name);
  const [taxId, setTaxId] = useState(organization.taxId);
  const toast = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateOrganization(params.orgId, { name, taxId });
      await queryClient.invalidateQueries({ queryKey: organizationQuery(params.orgId).queryKey });
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteOrganization(params.orgId);
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      toast.success(t("common.deletedSuccessfully"));
      void navigate("/organizations", { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsDeleting(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${params.orgId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("orgSettings.title")}</h1>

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
