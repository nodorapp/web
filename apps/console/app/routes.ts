import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

// Route names and shapes mirror mobile's AppRoutes (lib/core/router/app_router.dart)
// so both clients talk about the same screens with the same words.
// Project/org scoping is in the URL itself (ADR-0040) — never a header,
// never an implicit "active" id — so every project route nests under its
// organization's id.
//
// Every `orgs/:orgId/*` route nests under org-layout.tsx (pathless), which
// renders the shared sidebar/org-switcher/user-menu chrome (AppShell) once
// instead of each page wiring its own — the UI polish pass that replaced
// the bare, unstyled per-page nav links.
export default [
  index("routes/home.tsx"),
  route("login", "routes/login.tsx"),
  // Outside org-layout: the invitee isn't a member of the target
  // organization yet, so there's no sidebar/org-switcher chrome to show.
  route("invite", "routes/invite.tsx"),
  route("organizations", "routes/organizations.tsx"),
  // Stable, org-agnostic entry point that redirects to orgs/:orgId/account
  // — for links that can't embed a dynamic org id (Play Console's
  // account-deletion URL, a support email, a bookmark).
  route("account", "routes/account-redirect.tsx"),
  layout("routes/org-layout.tsx", [
    route("orgs/:orgId", "routes/org-dashboard.tsx"),
    route("orgs/:orgId/settings", "routes/org-settings.tsx"),
    // Account-level, not org-scoped (the user's own profile and account
    // deletion, ADR-0042) — nested here anyway for the shared AppShell
    // chrome, the same reasoning as project-categories below. Reached
    // from the sidebar's own user menu, not from org navigation.
    route("orgs/:orgId/account", "routes/account-settings.tsx"),
    route("orgs/:orgId/members", "routes/org-members.tsx"),
    route("orgs/:orgId/projects", "routes/projects-list.tsx"),
    route("orgs/:orgId/billing", "routes/billing.tsx"),
    route("orgs/:orgId/tickets", "routes/tickets-list.tsx"),
    route("orgs/:orgId/tickets/:ticketId", "routes/ticket-detail.tsx"),
    route("orgs/:orgId/checklists", "routes/checklist-templates-list.tsx"),
    route("orgs/:orgId/checklists/:templateId", "routes/checklist-template-detail.tsx"),
    // A reference list a project-level feature (Observations) consumes,
    // not an account-level setting — its own org-scoped page, the same
    // reason checklist_templates gets one instead of living in org
    // settings, reached by a link from the Observations screen.
    route("orgs/:orgId/observation-classifications", "routes/observation-classifications-list.tsx"),
    // Platform-wide, not org-scoped data (every organization shares the
    // same category list) — still nested here so it gets the shared
    // AppShell chrome, the same reason observation-classifications above
    // does even though its platform-default tier isn't org-scoped either.
    // Reachable only from the sidebar's platform-admin nav entry; the page
    // itself and every write it makes are still re-checked server-side.
    route("orgs/:orgId/project-categories", "routes/project-categories-list.tsx"),
    // Same platform-wide-but-chrome-wrapped reasoning as project-categories
    // above: the cross-organization support inbox isn't scoped to :orgId
    // at all (it's every organization's tickets), but still needs the
    // sidebar/org-switcher chrome. Reachable only from the sidebar's
    // platform-admin nav entry; the API re-checks on every call.
    route("orgs/:orgId/admin-tickets", "routes/admin-tickets-list.tsx"),
    // Same platform-wide-but-chrome-wrapped reasoning as project-categories
    // and admin-tickets above — who holds platform-admin access isn't
    // scoped to any one organization either.
    route("orgs/:orgId/platform-admins", "routes/platform-admins-list.tsx"),
    // Same reasoning again — every organization on the platform, not
    // scoped to :orgId, nested here only for the shared chrome.
    route("orgs/:orgId/platform-organizations", "routes/platform-organizations-list.tsx"),
    // A project's own tab bar (Overview/Observations/Check reports/Minutes),
    // rendered once by project-layout.tsx instead of each of these routes
    // wiring its own "back to project" link and nav.
    layout("routes/project-layout.tsx", [
      route("orgs/:orgId/projects/:projectId", "routes/project-detail.tsx"),
      // Observations has no separate detail route: each row expands in
      // place (ObservationRow) instead of navigating away, since a
      // project's observation list is usually short enough that a
      // click-through page was adding a step, not removing clutter.
      route("orgs/:orgId/projects/:projectId/observations", "routes/observations-list.tsx"),
      route("orgs/:orgId/projects/:projectId/checkreports", "routes/checkreports-list.tsx"),
      route(
        "orgs/:orgId/projects/:projectId/checkreports/:checkReportId",
        "routes/checkreport-detail.tsx",
      ),
      route("orgs/:orgId/projects/:projectId/minutes", "routes/minutes-list.tsx"),
      route("orgs/:orgId/projects/:projectId/minutes/:minuteId", "routes/minute-detail.tsx"),
      route("orgs/:orgId/projects/:projectId/documents", "routes/documents-list.tsx"),
    ]),
  ]),
] satisfies RouteConfig;
