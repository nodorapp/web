import { apiFetch } from "../http/client";

export interface Ticket {
  id: string;
  organizationId: string;
  title: string;
  isClosed: boolean;
}

interface TicketResponse {
  id: string;
  organization_id: string;
  title: string;
  is_closed: boolean;
}

function toTicket(data: TicketResponse): Ticket {
  return { id: data.id, organizationId: data.organization_id, title: data.title, isClosed: data.is_closed };
}

export async function listTickets(organizationId: string): Promise<Ticket[]> {
  const data = await apiFetch<TicketResponse[]>(`/organizations/${organizationId}/tickets`);
  return data.map(toTicket);
}

export async function getTicket(ticketId: string): Promise<Ticket> {
  return toTicket(await apiFetch<TicketResponse>(`/tickets/${ticketId}`));
}

export async function createTicket(organizationId: string, title: string): Promise<Ticket> {
  return toTicket(
    await apiFetch<TicketResponse>(`/organizations/${organizationId}/tickets`, {
      method: "POST",
      body: { title },
    }),
  );
}

export async function closeTicket(ticketId: string): Promise<void> {
  await apiFetch<void>(`/tickets/${ticketId}/close`, { method: "POST" });
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  authorId: string;
  message: string;
}

interface MessageResponse {
  id: string;
  ticket_id: string;
  author_id: string;
  message: string;
}

function toMessage(data: MessageResponse): TicketMessage {
  return { id: data.id, ticketId: data.ticket_id, authorId: data.author_id, message: data.message };
}

export async function listTicketMessages(ticketId: string): Promise<TicketMessage[]> {
  const data = await apiFetch<MessageResponse[]>(`/tickets/${ticketId}/messages`);
  return data.map(toMessage);
}

export async function createTicketMessage(ticketId: string, message: string): Promise<TicketMessage> {
  return toMessage(
    await apiFetch<MessageResponse>(`/tickets/${ticketId}/messages`, {
      method: "POST",
      body: { message },
    }),
  );
}
