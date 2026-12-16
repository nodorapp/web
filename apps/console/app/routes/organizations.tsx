import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { switchOrganization } from "../core/organizations/active-org";
import { organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/organizations";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organizations — Nodora Console" }];
}

export function clientLoader() {
  requireAuth();
  return queryClient.ensureQueryData(organizationsQuery());
}

// Picking one here does the same thing the org switcher on the dashboard
// does (PATCH /me, ADR-0037) — this page doubles as the landing spot when
// there's no current organization yet and as the full list (create/settings
// land in Phase 4).
export default function Organizations({ loaderData }: Route.ComponentProps) {
  const { data: organizations } = useQuery({ ...organizationsQuery(), initialData: loaderData });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  async function selectOrganization(id: string) {
    setSwitchingId(id);
    setError(null);
    try {
      await switchOrganization(id);
      void navigate(`/orgs/${id}`);
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setSwitchingId(null);
    }
  }

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Organizations</h1>
      {error !== null && <p className="text-red-600">{error}</p>}
      <ul className="mt-4 space-y-2">
        {organizations.map((org) => (
          <li key={org.id}>
            <button
              type="button"
              onClick={() => void selectOrganization(org.id)}
              disabled={switchingId === org.id}
              className="underline disabled:opacity-50"
            >
              {org.name}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
