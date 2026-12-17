import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Globe, MessageSquare, Smartphone } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { createObservation } from "../core/observations/observations-api";
import { observationClassificationsQuery, observationsQuery } from "../core/observations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/observations-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Observations — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [observations, classifications] = await Promise.all([
    queryClient.ensureQueryData(observationsQuery(params.projectId)),
    queryClient.ensureQueryData(observationClassificationsQuery(params.orgId)),
  ]);
  return { observations, classifications };
}

export default function ObservationsList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: observations } = useQuery({ ...observationsQuery(projectId), initialData: loaderData.observations });
  const { data: classifications } = useQuery({
    ...observationClassificationsQuery(orgId),
    initialData: loaderData.classifications,
  });

  const [comment, setComment] = useState("");
  const [classificationId, setClassificationId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      await createObservation(projectId, {
        kind: "field_note",
        comment,
        classificationId: classificationId !== "" ? classificationId : null,
      });
      setComment("");
      setClassificationId("");
      await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  function classificationLabel(id: string | null) {
    return classifications.find((c) => c.id === id)?.label ?? null;
  }

  const visible = observations.filter((o) => !o.isHidden);

  return (
    <>
      <p className="text-sm text-muted">{t("observations.description")}</p>
      {error !== null && <p className="mt-2 text-sm text-danger">{error}</p>}

      <form
        onSubmit={(e) => void handleCreate(e)}
        className="mt-4 max-w-lg space-y-3 rounded-xl border border-border bg-surface p-5 shadow-sm"
      >
        <label className="block text-sm">
          <span className="font-medium text-fg">{t("observations.comment")}</span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-fg">{t("observations.classification")}</span>
          <select
            value={classificationId}
            onChange={(e) => setClassificationId(e.target.value)}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">{t("observations.noClassification")}</option>
            {classifications.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={isCreating}>
          {t("common.create")}
        </Button>
      </form>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("observations.noObservationsYet")}
        </p>
      ) : (
        <ul className="mt-4 max-w-lg space-y-2">
          {visible.map((observation) => {
            const label = classificationLabel(observation.classificationId);
            return (
              <li key={observation.id}>
                <Link
                  to={`/orgs/${orgId}/projects/${projectId}/observations/${observation.id}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
                >
                  <MessageSquare className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium text-fg">
                        {t("observations.observationNumber", { number: observation.sequenceNumber })}
                      </span>
                      {label !== null && <Badge variant="primary">{label}</Badge>}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {observation.comment !== "" ? observation.comment : t("observations.noComment")}
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="neutral">{observation.status}</Badge>
                    {/* created_from is the "proof of real field work" signal
                        (see the classifications ADR): web is a desk entry,
                        mobile carries real GPS coordinates (shown on the
                        detail page). */}
                    <Badge variant={observation.createdFrom === "mobile" ? "success" : "neutral"}>
                      {observation.createdFrom === "mobile" ? (
                        <Smartphone className="h-3 w-3" strokeWidth={2} />
                      ) : (
                        <Globe className="h-3 w-3" strokeWidth={2} />
                      )}
                      {observation.createdFrom === "mobile" ? t("observations.fromMobile") : t("observations.fromWeb")}
                    </Badge>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
