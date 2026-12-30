import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Inbox } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Badge } from "../components/ui/Badge";
import { requireAuth } from "../core/auth/guards";
import { formatRelativeTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { meQuery } from "../core/organizations/queries";
import { ticketsForPlatformAdminQuery } from "../core/tickets/queries";
import type { TicketSummary } from "../core/tickets/tickets-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/admin-tickets-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Support inbox — Nodora Console" }];
}

// Mirrors project-categories-list.tsx's own platform-admin gating: the
// API itself re-checks and 403s a non-admin, so a non-admin's loader
// skips the list query entirely rather than let that throw — the page
// falls back to the same "forbidden" message instead.
export async function clientLoader(_: Route.ClientLoaderArgs) {
  requireAuth();
  const me = await queryClient.ensureQueryData(meQuery());
  if (!me.isPlatformAdmin) return [];
  return queryClient.ensureQueryData(ticketsForPlatformAdminQuery());
}

type AdminFilter = "needsReply" | "open" | "all";

function matchesFilter(ticket: TicketSummary, filter: AdminFilter): boolean {
  if (filter === "needsReply") return !ticket.isClosed && ticket.awaitingAdminReply;
  if (filter === "open") return !ticket.isClosed;
  return true;
}

export default function AdminTicketsList({ loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const timezone = useTimezone();
  const { data: me } = useQuery(meQuery());
  const { data: tickets } = useQuery({
    ...ticketsForPlatformAdminQuery(),
    initialData: loaderData,
    enabled: me?.isPlatformAdmin === true,
  });

  const [filter, setFilter] = useState<AdminFilter>("needsReply");

  const needsReplyCount = tickets.filter((ticket) => matchesFilter(ticket, "needsReply")).length;
  const visible = tickets.filter((ticket) => matchesFilter(ticket, filter));

  return (
    <div className="p-8">
      <button type="button" onClick={() => void navigate(-1)} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </button>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Inbox className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("platformAdmin.supportInbox.title")}</h1>
          <p className="text-sm text-muted">{t("platformAdmin.supportInbox.hint")}</p>
        </div>
      </div>

      {me !== undefined && !me.isPlatformAdmin ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-danger shadow-sm">
          {t("platformAdmin.forbidden")}
        </p>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-1 border-b border-border">
            {(["needsReply", "open", "all"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  filter === value ? "border-primary text-primary" : "border-transparent text-muted hover:text-fg"
                }`}
              >
                {t(`platformAdmin.supportInbox.filter.${value}`)}
                {value === "needsReply" && needsReplyCount > 0 && (
                  <span className="ml-1.5 text-xs text-muted">({needsReplyCount})</span>
                )}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
              {t("platformAdmin.supportInbox.noTicketsYet")}
            </p>
          ) : (
            <ul className="mt-4 max-w-2xl space-y-2">
              {visible.map((ticket) => (
                <li key={ticket.id}>
                  <Link
                    to={`/orgs/${ticket.organizationId}/tickets/${ticket.id}`}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-fg">{ticket.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {ticket.organizationName} &middot;{" "}
                        {t("tickets.updated", { time: formatRelativeTime(ticket.updatedAt, timezone, i18n.language) })}
                      </span>
                    </span>
                    {ticket.isClosed ? (
                      <Badge variant="neutral">{t("tickets.closed")}</Badge>
                    ) : ticket.awaitingAdminReply ? (
                      <Badge variant="warning">{t("platformAdmin.supportInbox.needsReply")}</Badge>
                    ) : (
                      <Badge variant="success">{t("platformAdmin.supportInbox.awaitingCustomer")}</Badge>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
