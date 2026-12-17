import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("tickets.title")}</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {tickets.map((ticket) => (
          <li key={ticket.id} className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
            <Link to={`/orgs/${orgId}/tickets/${ticket.id}`} className="underline">
              {ticket.title}
            </Link>
            {ticket.isClosed && <span className="text-sm text-muted">{t("tickets.closed")}</span>}
          </li>
        ))}
        {tickets.length === 0 && <p className="text-muted">{t("tickets.noTicketsYet")}</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("tickets.newTicket")}</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 flex max-w-sm items-end gap-2">
        <label className="flex-1">
          {t("tickets.titleLabel")}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <button type="submit" disabled={isCreating} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          {t("common.create")}
        </button>
      </form>
    </div>
  );
}
