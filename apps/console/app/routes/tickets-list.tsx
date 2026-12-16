import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { ticketsQuery } from "../core/tickets/queries";
import { createTicket } from "../core/tickets/tickets-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/tickets-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tickets — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(ticketsQuery(params.orgId));
}

export default function TicketsList({ params, loaderData }: Route.ComponentProps) {
  const orgId = params.orgId;
  const { data: tickets } = useQuery({ ...ticketsQuery(orgId), initialData: loaderData });
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      await createTicket(orgId, title);
      setTitle("");
      await queryClient.invalidateQueries({ queryKey: ticketsQuery(orgId).queryKey });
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
      <h1 className="mt-2 text-xl font-semibold">Support tickets</h1>
      {error !== null && <p className="text-red-600">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {tickets.map((ticket) => (
          <li key={ticket.id} className="flex items-center justify-between rounded border px-3 py-2">
            <Link to={`/orgs/${orgId}/tickets/${ticket.id}`} className="underline">
              {ticket.title}
            </Link>
            {ticket.isClosed && <span className="text-sm text-slate-500">Closed</span>}
          </li>
        ))}
        {tickets.length === 0 && <p className="text-slate-600">No tickets yet.</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">New ticket</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 flex max-w-sm items-end gap-2">
        <label className="flex-1">
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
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
