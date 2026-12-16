import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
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
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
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
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setIsHiding(false);
    }
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}/observations`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">Observation #{observation.sequenceNumber}</h1>
      <p className="text-sm text-slate-500">
        {observation.kind} — {observation.status}
      </p>
      {error !== null && <p className="text-red-600">{error}</p>}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
        <label className="block">
          Comment
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={4}
            className="mt-1 block w-full rounded border px-2 py-1"
          />
        </label>
        <button type="submit" disabled={isSaving} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50">
          Save
        </button>
      </form>

      <button type="button" onClick={() => void handleHide()} disabled={isHiding} className="mt-4 text-red-600 underline disabled:opacity-50">
        Hide observation
      </button>
    </main>
  );
}
