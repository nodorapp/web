import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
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
  const { orgId, ticketId } = params;
  const { data: ticket } = useQuery({ ...ticketQuery(ticketId), initialData: loaderData.ticket });
  const { data: messages } = useQuery({ ...ticketMessagesQuery(ticketId), initialData: loaderData.messages });

  const [reply, setReply] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (reply.trim() === "") return;
    setIsSending(true);
    setError(null);
    try {
      await createTicketMessage(ticketId, reply.trim());
      setReply("");
      await queryClient.invalidateQueries({ queryKey: ticketMessagesQuery(ticketId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleClose() {
    setIsClosing(true);
    setError(null);
    try {
      await closeTicket(ticketId);
      await queryClient.invalidateQueries({ queryKey: ticketQuery(ticketId).queryKey });
      await queryClient.invalidateQueries({ queryKey: ticketsQuery(orgId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsClosing(false);
    }
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}/tickets`} className="underline">
        &larr; Back
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-xl font-semibold">{ticket.title}</h1>
        {ticket.isClosed ? (
          <span className="text-sm text-slate-500">Closed</span>
        ) : (
          <button type="button" onClick={() => void handleClose()} disabled={isClosing} className="text-sm underline disabled:opacity-50">
            Close ticket
          </button>
        )}
      </div>
      {error !== null && <p className="text-red-600">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {messages.map((message) => (
          <li key={message.id} className="rounded border px-3 py-2">
            {message.message}
          </li>
        ))}
        {messages.length === 0 && <p className="text-slate-600">No messages yet.</p>}
      </ul>

      {!ticket.isClosed && (
        <form onSubmit={(e) => void handleSend(e)} className="mt-4 flex max-w-lg items-end gap-2">
          <label className="flex-1">
            Reply
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={2}
              className="mt-1 block w-full rounded border px-2 py-1"
            />
          </label>
          <button type="submit" disabled={isSending} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50">
            Send
          </button>
        </form>
      )}
    </main>
  );
}
