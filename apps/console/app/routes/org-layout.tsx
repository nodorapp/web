import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useNavigate } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { useToast } from "../components/ui/Toast";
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

// Every child route under here scopes its own data to :orgId — if the
// signed-in user stops belonging to it (removed by an admin, the org
// itself deleted) mid-session, the next request any of those loaders
// makes fails, and with no boundary of its own that error would bubble
// all the way to root.tsx's generic "Oops!" dead end. This catches it
// at the one place that's true for every page under here, and sends
// the visitor back to pick an organization they still belong to,
// instead of leaving them stuck on a page that can't load.
export function ErrorBoundary() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    toast.error(t("orgLayout.accessLost"));
    void navigate("/organizations", { replace: true });
    // Intentionally run once on mount only — toast/navigate/t are stable
    // enough for this fire-and-forget redirect, and re-running on every
    // render would re-fire the toast and the navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
