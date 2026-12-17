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
    <main className="flex min-h-screen items-start justify-center bg-bg p-4 py-16">
      <div className="w-full max-w-sm">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-base font-bold text-white">
          N
        </div>
        <h1 className="mt-4 text-center text-xl font-semibold tracking-tight text-fg">
          Choose an organization
        </h1>
        {error !== null && <p className="mt-2 text-center text-sm text-danger">{error}</p>}

        {organizations.length > 0 && (
          <ul className="mt-6 space-y-2">
            {organizations.map((org) => (
              <li key={org.id}>
                <button
                  type="button"
                  onClick={() => void selectOrganization(org.id)}
                  disabled={switchingId === org.id}
                  className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-left text-sm font-medium text-fg shadow-sm transition-colors hover:bg-bg disabled:opacity-50"
                >
                  {org.name}
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-6 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <h2 className="text-sm font-semibold text-fg">New organization</h2>
          <label className="mt-3 block text-sm">
            <span className="text-muted">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <button
            type="submit"
            disabled={isCreating}
            className="mt-3 w-full rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none"
          >
            Create
          </button>
        </form>
      </div>
    </main>
  );
}
