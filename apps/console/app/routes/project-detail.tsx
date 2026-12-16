import { requireAuth } from "../core/auth/guards";
import type { Route } from "./+types/project-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Project — Nodora Console" }];
}

export function clientLoader() {
  requireAuth();
}

export default function ProjectDetail({ params }: Route.ComponentProps) {
  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Project {params.projectId}</h1>
      <p className="text-slate-600">Organization: {params.orgId}</p>
      <p className="text-slate-600">Project data/membership land in Phase 4.</p>
    </main>
  );
}
