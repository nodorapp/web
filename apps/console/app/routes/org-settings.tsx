import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { deleteOrganization, updateOrganization } from "../core/organizations/organizations-api";
import { organizationQuery, organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-settings";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organization Settings — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(organizationQuery(params.orgId));
}

export default function OrgSettings({ params, loaderData }: Route.ComponentProps) {
  const { data: organization } = useQuery({
    ...organizationQuery(params.orgId),
    initialData: loaderData,
  });
  const navigate = useNavigate();
  const [name, setName] = useState(organization.name);
  const [taxId, setTaxId] = useState(organization.taxId);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateOrganization(params.orgId, { name, taxId });
      await queryClient.invalidateQueries({ queryKey: organizationQuery(params.orgId).queryKey });
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteOrganization(params.orgId);
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      void navigate("/organizations", { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
      setIsDeleting(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${params.orgId}`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">Organization Settings</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
        <label className="block">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="block">
          Tax ID
          <input
            value={taxId}
            onChange={(e) => setTaxId(e.target.value)}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <button type="submit" disabled={isSaving} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          Save
        </button>
      </form>

      <div className="mt-8 border-t pt-4">
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isDeleting}
          className="text-danger underline disabled:opacity-50"
        >
          Delete organization
        </button>
      </div>
    </div>
  );
}
