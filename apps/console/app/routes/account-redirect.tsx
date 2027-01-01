import { redirect } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { ensureActiveOrgLoaded } from "../core/organizations/active-org";
import type { Route } from "./+types/account-redirect";

// A stable, org-agnostic entry point for account settings/deletion
// (ADR-0042) — the real page is nested at orgs/:orgId/account purely
// for the shared AppShell chrome (see routes.ts's comment on that
// route), but an external link (Play Console's account-deletion URL,
// a support email, a bookmark) can't embed a dynamic org id. Same
// redirect pattern as home.tsx's "/".
export async function clientLoader() {
  requireAuth();
  const organizationId = await ensureActiveOrgLoaded();
  throw redirect(organizationId !== null ? `/orgs/${organizationId}/account` : "/organizations");
}

export default function AccountRedirect(_: Route.ComponentProps) {
  return null;
}
