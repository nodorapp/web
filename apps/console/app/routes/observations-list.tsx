import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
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
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsCreating(false);
    }
  }

  const visible = observations.filter((o) => !o.isHidden);

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">Observations</h1>
      {error !== null && <p className="text-red-600">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {visible.map((observation) => (
          <li key={observation.id} className="rounded border px-3 py-2">
            <Link to={`/orgs/${orgId}/projects/${projectId}/observations/${observation.id}`} className="underline">
              #{observation.sequenceNumber} — {observation.comment !== "" ? observation.comment : "(no comment)"}
            </Link>
            <span className="ml-2 text-sm text-slate-500">{observation.status}</span>
          </li>
        ))}
        {visible.length === 0 && <p className="text-slate-600">No observations yet.</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">New field note</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 flex max-w-lg items-end gap-2">
        <label className="flex-1">
          Comment
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={2}
            className="mt-1 block w-full rounded border px-2 py-1"
          />
        </label>
        <button type="submit" disabled={isCreating} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50">
          Create
        </button>
      </form>
    </main>
  );
}
