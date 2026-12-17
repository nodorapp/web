import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { projectQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/project-layout";

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(projectQuery(params.projectId));
}

// Shared chrome for every `/orgs/:orgId/projects/:projectId/*` screen — a
// persistent tab bar (Overview/Observations/Check reports/Minutes), the
// same "render shared chrome once in a layout route" pattern org-layout.tsx
// already uses for the sidebar. Before this, Observations/Check
// reports/Minutes only linked back to the project overview, not to each
// other, so jumping between them meant a detour through Overview every
// time — tabs make all four one click apart from any of them.
export default function ProjectLayout({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: project } = useQuery({ ...projectQuery(projectId), initialData: loaderData });

  const tabs = [
    { to: `/orgs/${orgId}/projects/${projectId}`, label: t("projectDetail.overview"), end: true },
    { to: `/orgs/${orgId}/projects/${projectId}/observations`, label: t("projectDetail.observations"), end: false },
    { to: `/orgs/${orgId}/projects/${projectId}/checkreports`, label: t("projectDetail.checkReports"), end: false },
    { to: `/orgs/${orgId}/projects/${projectId}/minutes`, label: t("projectDetail.minutes"), end: false },
    { to: `/orgs/${orgId}/projects/${projectId}/documents`, label: t("projectDetail.documents"), end: false },
  ];

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{project.name}</h1>

      <nav className="mt-4 flex gap-1 border-b border-border">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted hover:border-border hover:text-fg"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}
