import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { switchOrganization } from "../core/organizations/active-org";
import { createOrganization } from "../core/organizations/organizations-api";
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
// there's no current organization yet and as the full list; settings land
// on their own page per org (routes/org-settings.tsx).
export default function Organizations({ loaderData }: Route.ComponentProps) {
  const { data: organizations } = useQuery({ ...organizationsQuery(), initialData: loaderData });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      const org = await createOrganization({ name, taxId: "" });
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      await selectOrganization(org.id);
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setIsCreating(false);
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
        {organizations.length === 0 && <p className="text-slate-600">No organizations yet.</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">New organization</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 flex max-w-sm items-end gap-2">
        <label className="flex-1">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 block w-full rounded border px-2 py-1"
          />
        </label>
        <button type="submit" disabled={isCreating} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50">
          Create
        </button>
      </form>
    </main>
  );
}
