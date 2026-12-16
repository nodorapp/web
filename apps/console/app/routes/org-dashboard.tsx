import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { logout } from "../core/auth/auth";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { switchOrganization } from "../core/organizations/active-org";
import { organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-dashboard";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Nodora Console" }];
}

export function clientLoader() {
  requireAuth();
  return queryClient.ensureQueryData(organizationsQuery());
}

// The actual landing page after "/" resolves the active organization —
// billing/tickets/reports (ADR-0040) land in later phases.
export default function OrgDashboard({ params, loaderData }: Route.ComponentProps) {
  const { data: organizations } = useQuery({ ...organizationsQuery(), initialData: loaderData });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);

  // Keeps the <select> in sync if the org id in the URL changes some other
  // way (e.g. browser back/forward) without this component re-mounting.
  useEffect(() => setError(null), [params.orgId]);

  async function handleSwitch(nextOrgId: string) {
    if (nextOrgId === params.orgId) return;
    setIsSwitching(true);
    setError(null);
    try {
      await switchOrganization(nextOrgId);
      void navigate(`/orgs/${nextOrgId}`);
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setIsSwitching(false);
    }
  }

  async function handleLogout() {
    await logout();
    void navigate("/login", { replace: true });
  }

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Nodora Console</h1>
      <p className="text-slate-600">Organization: {params.orgId}</p>

      {error !== null && <p className="text-red-600">{error}</p>}

      {organizations.length > 1 && (
        <label className="mt-4 block">
          Switch organization
          <select
            value={params.orgId}
            disabled={isSwitching}
            onChange={(e) => void handleSwitch(e.target.value)}
            className="ml-2 rounded border px-2 py-1"
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <nav className="mt-6 flex gap-4">
        <Link to={`/orgs/${params.orgId}/projects`} className="underline">
          Projects
        </Link>
        <Link to={`/orgs/${params.orgId}/members`} className="underline">
          Members
        </Link>
        <Link to={`/orgs/${params.orgId}/settings`} className="underline">
          Settings
        </Link>
        <Link to={`/orgs/${params.orgId}/billing`} className="underline">
          Billing
        </Link>
        <Link to={`/orgs/${params.orgId}/tickets`} className="underline">
          Tickets
        </Link>
        <Link to={`/orgs/${params.orgId}/checklists`} className="underline">
          Checklists
        </Link>
      </nav>

      <p className="mt-4 text-slate-600">Observations, check reports, and minutes live per-project — open a project to see them.</p>
      <button type="button" onClick={() => void handleLogout()} className="mt-4 underline">
        Sign out
      </button>
    </main>
  );
}
