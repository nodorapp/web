import { useQuery } from "@tanstack/react-query";
import { Building2, CheckCircle2, MapPin, Plus, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ProjectsMap } from "../components/projects/ProjectsMap";
import { StatCard } from "../components/ui/StatCard";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { createProject } from "../core/projects/projects-api";
import { projectsQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-dashboard";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Dashboard — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  return queryClient.ensureQueryData(projectsQuery(params.orgId));
}

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });

function formatAmount(amount: number | null): string {
  return amount === null ? "—" : numberFormat.format(amount);
}

function formatArea(area: number | null): string {
  return area === null ? "—" : `${numberFormat.format(area)} m²`;
}

// The first screen a signed-in visit lands on (ADR-0040) — KPIs, a map of
// every project with a confirmed location, and the full projects table,
// replacing what used to be a bare link list.
export default function OrgDashboard({ params, loaderData }: Route.ComponentProps) {
  const orgId = params.orgId;
  const { data: projects } = useQuery({ ...projectsQuery(orgId), initialData: loaderData });
  const [isCreating, setIsCreating] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const total = projects.length;
  const finished = projects.filter((p) => p.isFinished).length;
  const active = total - finished;
  const located = projects.filter((p) => p.latitude !== null && p.longitude !== null).length;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      await createProject(orgId, { name });
      setName("");
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: projectsQuery(orgId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Dashboard</h1>
          <p className="mt-0.5 text-sm text-muted">An overview of every project in this organization.</p>
        </div>
        <Button onClick={() => setIsFormOpen((open) => !open)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          New project
        </Button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total projects" value={String(total)} icon={Building2} tone="neutral" />
        <StatCard label="Active" value={String(active)} icon={TrendingUp} tone="primary" />
        <StatCard label="Finished" value={String(finished)} icon={CheckCircle2} tone="success" />
        <StatCard label="On map" value={`${located} / ${total}`} icon={MapPin} tone="warning" />
      </div>

      <h2 className="mt-8 text-lg font-semibold text-fg">Project locations</h2>
      <div className="mt-3">
        <ProjectsMap orgId={orgId} projects={projects} />
      </div>

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-6 flex items-end gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm"
        >
          <label className="flex-1 text-sm">
            <span className="font-medium text-fg">Project name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <Button type="submit" disabled={isCreating}>
            Create
          </Button>
          <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
            Cancel
          </Button>
        </form>
      )}
      {error !== null && <p className="mt-2 text-sm text-danger">{error}</p>}

      <h2 className="mt-8 text-lg font-semibold text-fg">Projects</h2>
      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        {projects.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">No projects yet — create the first one above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Investment</th>
                <th className="px-4 py-3 font-medium">Surface area</th>
                <th className="px-4 py-3 font-medium">Location</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id} className="border-b border-border last:border-0 hover:bg-bg">
                  <td className="px-4 py-3">
                    <Link
                      to={`/orgs/${orgId}/projects/${project.id}`}
                      className="font-medium text-fg hover:text-primary"
                    >
                      {project.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {project.isFinished ? (
                      <Badge variant="success">Finished</Badge>
                    ) : (
                      <Badge variant="primary">Active</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{formatAmount(project.investmentAmount)}</td>
                  <td className="px-4 py-3 text-muted">{formatArea(project.surfaceArea)}</td>
                  <td className="px-4 py-3">
                    {project.latitude !== null && project.longitude !== null ? (
                      <MapPin className="h-4 w-4 text-success" strokeWidth={2} />
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
