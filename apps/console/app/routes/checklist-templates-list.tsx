import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { checklistTemplatesQuery } from "../core/checklists/queries";
import { createTemplate } from "../core/checklists/templates-api";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checklist-templates-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Checklists — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(checklistTemplatesQuery(params.orgId));
}

export default function ChecklistTemplatesList({ params, loaderData }: Route.ComponentProps) {
  const orgId = params.orgId;
  const { data: templates } = useQuery({ ...checklistTemplatesQuery(orgId), initialData: loaderData });

  const ownTemplates = templates.filter((t) => !t.isMaster);
  const masterTemplates = templates.filter((t) => t.isMaster);

  const [name, setName] = useState("");
  const [norm, setNorm] = useState("");
  const [itemsText, setItemsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      const items = itemsText.split("\n").map((line) => line.trim()).filter((line) => line !== "");
      await createTemplate(orgId, { name, norm, items });
      setName("");
      setNorm("");
      setItemsText("");
      await queryClient.invalidateQueries({ queryKey: checklistTemplatesQuery(orgId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">Checklists</h1>
      <p className="text-slate-600">
        Base templates a check report gets created from — a check report is its own cloned
        entity once created, not tied back to edits made here afterward.
      </p>
      {error !== null && <p className="text-red-600">{error}</p>}

      <h2 className="mt-6 text-lg font-semibold">Your templates</h2>
      <ul className="mt-2 max-w-lg space-y-2">
        {ownTemplates.map((template) => (
          <li key={template.id} className="rounded border px-3 py-2">
            <Link to={`/orgs/${orgId}/checklists/${template.id}`} className="underline">
              {template.name}
            </Link>
            {template.norm !== "" && <span className="ml-2 text-sm text-slate-500">({template.norm})</span>}
          </li>
        ))}
        {ownTemplates.length === 0 && <p className="text-slate-600">No templates yet.</p>}
      </ul>

      {masterTemplates.length > 0 && (
        <>
          <h2 className="mt-8 text-lg font-semibold">Platform templates</h2>
          <p className="text-sm text-slate-600">Read-only — managed by Nodora, not editable here.</p>
          <ul className="mt-2 max-w-lg space-y-2">
            {masterTemplates.map((template) => (
              <li key={template.id} className="rounded border px-3 py-2">
                {template.name}
                {template.norm !== "" && <span className="ml-2 text-sm text-slate-500">({template.norm})</span>}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-8 text-lg font-semibold">New template</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 max-w-sm space-y-3">
        <label className="block">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 block w-full rounded border px-2 py-1"
          />
        </label>
        <label className="block">
          Norm (optional)
          <input
            value={norm}
            onChange={(e) => setNorm(e.target.value)}
            className="mt-1 block w-full rounded border px-2 py-1"
          />
        </label>
        <label className="block">
          Items (one per line)
          <textarea
            value={itemsText}
            onChange={(e) => setItemsText(e.target.value)}
            rows={5}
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
