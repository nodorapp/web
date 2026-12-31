import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { translateClassificationLabel } from "../core/observations/classification-labels";
import { createClassification, deleteClassification } from "../core/observations/classifications-api";
import { observationClassificationsQuery } from "../core/observations/queries";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { meQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/observation-classifications-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Observation classifications — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [classifications, me] = await Promise.all([
    queryClient.ensureQueryData(observationClassificationsQuery(params.orgId)),
    queryClient.ensureQueryData(meQuery()),
  ]);
  return { classifications, me };
}

// Its own page, reached from the Observations screen rather than tucked
// into org settings: it's a reference list a project-level feature
// consumes (like checklist_templates, which also gets its own page
// instead of living in settings), not an account-level setting.
export default function ObservationClassificationsList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId } = params;
  const navigate = useNavigate();
  const { data: classifications } = useQuery({
    ...observationClassificationsQuery(orgId),
    initialData: loaderData.classifications,
  });
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });
  const isPlatformAdmin = me.isPlatformAdmin;

  const isOwnList = classifications.some((c) => c.organizationId === orgId);
  const [newLabel, setNewLabel] = useState("");
  const [asPlatformClassification, setAsPlatformClassification] = useState(false);
  const toast = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setIsAdding(true);
    try {
      await createClassification(asPlatformClassification ? null : orgId, {
        label: newLabel,
        sortOrder: classifications.length + 1,
      });
      setNewLabel("");
      setAsPlatformClassification(false);
      await queryClient.invalidateQueries({ queryKey: observationClassificationsQuery(orgId).queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsAdding(false);
    }
  }

  async function handleDelete(classificationId: string) {
    setDeletingId(classificationId);
    try {
      await deleteClassification(classificationId);
      await queryClient.invalidateQueries({ queryKey: observationClassificationsQuery(orgId).queryKey });
      toast.success(t("common.deletedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="p-8">
      <button
        type="button"
        onClick={() => void navigate(-1)}
        className="text-sm text-muted underline hover:text-fg"
      >
        &larr; {t("common.back")}
      </button>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("observationClassifications.title")}</h1>
      <p className="mt-1 max-w-lg text-sm text-muted">
        {isOwnList
          ? t("observationClassifications.ownHint")
          : t("observationClassifications.platformHint")}
      </p>

      {classifications.length === 0 ? (
        <p className="mt-4 max-w-sm rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("observationClassifications.noneYet")}
        </p>
      ) : (
        <ul className="mt-4 max-w-sm space-y-2">
          {classifications.map((c) => (
            <li
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2"
            >
              <span className="flex items-center gap-2 text-sm text-fg">
                {translateClassificationLabel(c, t)}
                {c.organizationId === null && <Badge variant="neutral">{t("checklists.platformBadge")}</Badge>}
              </span>
              {(c.organizationId === orgId || (c.organizationId === null && isPlatformAdmin)) && (
                <button
                  type="button"
                  onClick={() => void handleDelete(c.id)}
                  disabled={deletingId === c.id}
                  className="text-xs text-danger underline disabled:opacity-50"
                >
                  {t("common.remove")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={(e) => void handleAdd(e)} className="mt-4 max-w-sm space-y-3">
        <div className="flex items-end gap-2">
          <label className="flex-1 text-sm">
            <span className="font-medium text-fg">{t("observationClassifications.newLabel")}</span>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              required
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <Button type="submit" disabled={isAdding}>
            {t("common.create")}
          </Button>
        </div>
        {isPlatformAdmin && (
          <label className="flex items-center gap-2 text-sm text-fg">
            <input
              type="checkbox"
              checked={asPlatformClassification}
              onChange={(e) => setAsPlatformClassification(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary/20"
            />
            {t("observationClassifications.createAsPlatform")}
          </label>
        )}
      </form>
    </div>
  );
}
