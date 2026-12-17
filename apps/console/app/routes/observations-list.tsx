import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { observationsQuery } from "../core/observations/queries";
import { createObservation } from "../core/observations/observations-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/observations-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Observations — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(observationsQuery(params.projectId));
}

export default function ObservationsList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: observations } = useQuery({ ...observationsQuery(projectId), initialData: loaderData });

  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      await createObservation(projectId, { kind: "field_note", comment });
      setComment("");
      await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  const visible = observations.filter((o) => !o.isHidden);

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("observations.title")}</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {visible.map((observation) => (
          <li key={observation.id} className="rounded-lg border border-border bg-surface px-3 py-2">
            <Link to={`/orgs/${orgId}/projects/${projectId}/observations/${observation.id}`} className="underline">
              #{observation.sequenceNumber} — {observation.comment !== "" ? observation.comment : t("observations.noComment")}
            </Link>
            <span className="ml-2 text-sm text-muted">{observation.status}</span>
          </li>
        ))}
        {visible.length === 0 && <p className="text-muted">{t("observations.noObservationsYet")}</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("observations.newFieldNote")}</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 flex max-w-lg items-end gap-2">
        <label className="flex-1">
          {t("observations.comment")}
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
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
