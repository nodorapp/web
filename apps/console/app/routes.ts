import { type RouteConfig, index, route } from "@react-router/dev/routes";

// Route names and shapes mirror mobile's AppRoutes (lib/core/router/app_router.dart)
// so both clients talk about the same screens with the same words.
// Project/org scoping is in the URL itself (ADR-0040) — never a header,
// never an implicit "active" id — so every project route nests under its
// organization's id.
export default [
  index("routes/home.tsx"),
  route("login", "routes/login.tsx"),
  route("organizations", "routes/organizations.tsx"),
  route("orgs/:orgId", "routes/org-dashboard.tsx"),
  route("orgs/:orgId/settings", "routes/org-settings.tsx"),
  route("orgs/:orgId/members", "routes/org-members.tsx"),
  route("orgs/:orgId/projects", "routes/projects-list.tsx"),
  route("orgs/:orgId/projects/:projectId", "routes/project-detail.tsx"),
  route("orgs/:orgId/billing", "routes/billing.tsx"),
  route("orgs/:orgId/tickets", "routes/tickets-list.tsx"),
  route("orgs/:orgId/tickets/:ticketId", "routes/ticket-detail.tsx"),
  route("orgs/:orgId/checklists", "routes/checklist-templates-list.tsx"),
  route("orgs/:orgId/checklists/:templateId", "routes/checklist-template-detail.tsx"),
] satisfies RouteConfig;
