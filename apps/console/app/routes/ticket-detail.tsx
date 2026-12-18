import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { ticketMessagesQuery, ticketQuery, ticketsQuery } from "../core/tickets/queries";
import { closeTicket, createTicketMessage } from "../core/tickets/tickets-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/ticket-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Ticket — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [ticket, messages] = await Promise.all([
    queryClient.ensureQueryData(ticketQuery(params.ticketId)),
    queryClient.ensureQueryData(ticketMessagesQuery(params.ticketId)),
  ]);
  return { ticket, messages };
}

export default function TicketDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, ticketId } = params;
  const { data: ticket } = useQuery({ ...ticketQuery(ticketId), initialData: loaderData.ticket });
  const { data: messages } = useQuery({ ...ticketMessagesQuery(ticketId), initialData: loaderData.messages });

  const [reply, setReply] = useState("");
  const toast = useToast();
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  // No success toast on send — the new message appearing in the thread is
  // itself the confirmation.
  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (reply.trim() === "") return;
    setIsSending(true);
    try {
      await createTicketMessage(ticketId, reply.trim());
      setReply("");
      await queryClient.invalidateQueries({ queryKey: ticketMessagesQuery(ticketId).queryKey });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSending(false);
    }
  }

  async function handleClose() {
    setIsClosing(true);
    try {
      await closeTicket(ticketId);
      await queryClient.invalidateQueries({ queryKey: ticketQuery(ticketId).queryKey });
      await queryClient.invalidateQueries({ queryKey: ticketsQuery(orgId).queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsClosing(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/tickets`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">{ticket.title}</h1>
        {ticket.isClosed ? (
          <span className="text-sm text-muted">{t("tickets.closed")}</span>
        ) : (
          <button type="button" onClick={() => void handleClose()} disabled={isClosing} className="text-sm underline disabled:opacity-50">
            {t("tickets.closeTicket")}
          </button>
        )}
      </div>

      <ul className="mt-4 max-w-lg space-y-2">
        {messages.map((message) => (
          <li key={message.id} className="rounded-lg border border-border bg-surface px-3 py-2">
            {message.message}
          </li>
        ))}
        {messages.length === 0 && <p className="text-muted">{t("tickets.noMessagesYet")}</p>}
      </ul>

      {!ticket.isClosed && (
        <form onSubmit={(e) => void handleSend(e)} className="mt-4 flex max-w-lg items-end gap-2">
          <label className="flex-1">
            {t("tickets.reply")}
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={2}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <button type="submit" disabled={isSending} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
            {t("tickets.send")}
          </button>
        </form>
      )}
    </div>
  );
}
