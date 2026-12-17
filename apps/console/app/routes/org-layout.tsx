import { Outlet } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { requireAuth } from "../core/auth/guards";
import { meQuery, organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-layout";

// Shared chrome (sidebar nav, org switcher, user menu) for every
// `/orgs/:orgId/*` page — warms both queries AppShell reads so it never
// shows a loading flash for them; each child route still warms whatever
// it needs for its own content.
export function clientLoader() {
  requireAuth();
  return Promise.all([
    queryClient.ensureQueryData(organizationsQuery()),
    queryClient.ensureQueryData(meQuery()),
  ]);
}

export default function OrgLayout({ params }: Route.ComponentProps) {
  return (
    <AppShell orgId={params.orgId}>
      <Outlet />
    </AppShell>
  );
}
