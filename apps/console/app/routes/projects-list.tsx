import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { projectsQuery } from "../core/projects/queries";
import { createProject } from "../core/projects/projects-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/projects-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Projects — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(projectsQuery(params.orgId));
}

export default function ProjectsList({ params, loaderData }: Route.ComponentProps) {
  const orgId = params.orgId;
  const { data: projects } = useQuery({ ...projectsQuery(orgId), initialData: loaderData });
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      await createProject(orgId, { name });
      setName("");
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">Projects</h1>
      {error !== null && <p className="text-red-600">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {projects.map((project) => (
          <li key={project.id} className="rounded border px-3 py-2">
            <Link to={`/orgs/${orgId}/projects/${project.id}`} className="underline">
              {project.name}
            </Link>
            {project.isFinished && <span className="ml-2 text-sm text-slate-500">(finished)</span>}
          </li>
        ))}
        {projects.length === 0 && <p className="text-slate-600">No projects yet.</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">New project</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 flex max-w-sm items-end gap-2">
        <label className="flex-1">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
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
