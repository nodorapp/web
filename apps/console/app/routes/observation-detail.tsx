import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { hideObservation, updateObservation } from "../core/observations/observations-api";
import { observationQuery, observationsQuery } from "../core/observations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/observation-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Observation — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(observationQuery(params.observationId));
}

export default function ObservationDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId, observationId } = params;
  const { data: observation } = useQuery({ ...observationQuery(observationId), initialData: loaderData });
  const navigate = useNavigate();

  const [comment, setComment] = useState(observation.comment);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isHiding, setIsHiding] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateObservation(observationId, comment);
      await queryClient.invalidateQueries({ queryKey: observationQuery(observationId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleHide() {
    setIsHiding(true);
    setError(null);
    try {
      await hideObservation(observationId);
      await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });
      void navigate(`/orgs/${orgId}/projects/${projectId}/observations`, { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsHiding(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}/observations`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">
        {t("observations.observationNumber", { number: observation.sequenceNumber })}
      </h1>
      <p className="text-sm text-muted">
        {observation.kind} — {observation.status}
      </p>
      {error !== null && <p className="text-danger">{error}</p>}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
        <label className="block">
          {t("observations.comment")}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={4}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <button type="submit" disabled={isSaving} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          {t("common.save")}
        </button>
      </form>

      <button type="button" onClick={() => void handleHide()} disabled={isHiding} className="mt-4 text-danger underline disabled:opacity-50">
        {t("observations.hideObservation")}
      </button>
    </div>
  );
}
