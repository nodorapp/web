import { redirect } from "react-router";
import type { Route } from "./+types/projects-list";

// The projects table, map, and KPIs all live on the dashboard now
// (routes/org-dashboard.tsx) — this route stays only so an old bookmark
// or link still lands somewhere real instead of 404ing.
export function clientLoader({ params }: Route.ClientLoaderArgs) {
  throw redirect(`/orgs/${params.orgId}`);
}

export default function ProjectsList() {
  return null;
}
