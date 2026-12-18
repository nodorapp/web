import { useQuery } from "@tanstack/react-query";
import { ChevronRight, LifeBuoy, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { formatRelativeTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { ticketsQuery } from "../core/tickets/queries";
import { createTicket, type Ticket } from "../core/tickets/tickets-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/tickets-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Support tickets — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(ticketsQuery(params.orgId));
}

type StatusFilter = "open" | "closed" | "all";

function matchesFilter(ticket: Ticket, filter: StatusFilter): boolean {
  if (filter === "open") return !ticket.isClosed;
  if (filter === "closed") return ticket.isClosed;
  return true;
}

export default function TicketsList({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const orgId = params.orgId;
  const timezone = useTimezone();
  const { data: tickets } = useQuery({ ...ticketsQuery(orgId), initialData: loaderData });

  const [filter, setFilter] = useState<StatusFilter>("open");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      await createTicket(orgId, title);
      setTitle("");
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ticketsQuery(orgId).queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  const openCount = tickets.filter((ticket) => !ticket.isClosed).length;
  const visible = tickets.filter((ticket) => matchesFilter(ticket, filter));

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>

      <div className="mt-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <LifeBuoy className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">{t("tickets.title")}</h1>
            <p className="text-sm text-muted">{t("tickets.description")}</p>
          </div>
        </div>
        <Button onClick={() => setIsFormOpen((open) => !open)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("tickets.newTicket")}
        </Button>
      </div>

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-4 max-w-sm space-y-3 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("tickets.titleLabel")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={isCreating}>
              {t("common.create")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-6 flex items-center gap-1 border-b border-border">
        {(["open", "closed", "all"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              filter === value ? "border-primary text-primary" : "border-transparent text-muted hover:text-fg"
            }`}
          >
            {t(`tickets.filter.${value}`)}
            {value === "open" && openCount > 0 && <span className="ml-1.5 text-xs text-muted">({openCount})</span>}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("tickets.noTicketsYet")}
        </p>
      ) : (
        <ul className="mt-4 max-w-2xl space-y-2">
          {visible.map((ticket) => (
            <li key={ticket.id}>
              <Link
                to={`/orgs/${orgId}/tickets/${ticket.id}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">{ticket.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {t("tickets.updated", { time: formatRelativeTime(ticket.updatedAt, timezone, i18n.language) })}
                  </span>
                </span>
                <Badge variant={ticket.isClosed ? "neutral" : "primary"}>
                  {ticket.isClosed ? t("tickets.closed") : t("tickets.open")}
                </Badge>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
