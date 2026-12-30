import { apiFetch } from "../http/client";
import { connectionFailure, serverFailure } from "../http/app-failure";

export interface Ticket {
  id: string;
  organizationId: string;
  title: string;
  isClosed: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface TicketResponse {
  id: string;
  organization_id: string;
  title: string;
  is_closed: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

function toTicket(data: TicketResponse): Ticket {
  return {
    id: data.id,
    organizationId: data.organization_id,
    title: data.title,
    isClosed: data.is_closed,
    createdBy: data.created_by,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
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

/** One row of the platform-admin cross-organization inbox — a Ticket
 * plus its organization's name and enough about the most recent message
 * to say whose turn it is to reply, without opening every ticket. */
export interface TicketSummary extends Ticket {
  organizationName: string;
  lastMessageAt: string | null;
  awaitingAdminReply: boolean;
}

interface TicketSummaryResponse extends TicketResponse {
  organization_name: string;
  last_message_at: string | null;
  awaiting_admin_reply: boolean;
}

function toTicketSummary(data: TicketSummaryResponse): TicketSummary {
  return {
    ...toTicket(data),
    organizationName: data.organization_name,
    lastMessageAt: data.last_message_at,
    awaitingAdminReply: data.awaiting_admin_reply,
  };
}

/** Platform-admin only — the API itself re-checks and returns a 403 for
 * anyone else; the console only ever links here from the sidebar's own
 * platform-admin section. */
export async function listTicketsForPlatformAdmin(): Promise<TicketSummary[]> {
  const data = await apiFetch<TicketSummaryResponse[]>("/tickets");
  return data.map(toTicketSummary);
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  authorId: string;
  message: string;
  isFromPlatformAdmin: boolean;
  createdAt: string;
}

interface MessageResponse {
  id: string;
  ticket_id: string;
  author_id: string;
  message: string;
  is_from_platform_admin: boolean;
  created_at: string;
}

function toMessage(data: MessageResponse): TicketMessage {
  return {
    id: data.id,
    ticketId: data.ticket_id,
    authorId: data.author_id,
    message: data.message,
    isFromPlatformAdmin: data.is_from_platform_admin,
    createdAt: data.created_at,
  };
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

export interface TicketAttachment {
  id: string;
  status: string;
  mimeType: string;
  sizeBytes: number;
}

interface AttachmentResponse {
  id: string;
  status: string;
  mime_type?: string;
  size_bytes?: number;
  upload_url?: string;
}

function toAttachment(data: AttachmentResponse): TicketAttachment {
  return { id: data.id, status: data.status, mimeType: data.mime_type ?? "", sizeBytes: data.size_bytes ?? 0 };
}

export async function listTicketMessageMedia(messageId: string): Promise<TicketAttachment[]> {
  const data = await apiFetch<AttachmentResponse[]>(`/ticket-messages/${messageId}/media`);
  return data.map(toAttachment);
}

export async function getTicketAttachmentDownloadUrl(mediaId: string): Promise<string> {
  const data = await apiFetch<{ download_url: string }>(`/ticket-media/${mediaId}/download-url`);
  return data.download_url;
}

/**
 * Attaches a file to an already-created message, the same 3-step
 * request/PUT/confirm flow as observations' photo upload
 * (core/observations/media-api.ts) — mirrors tickets.Service's own
 * RequestMessageMediaUpload doc: the message must exist first, since
 * the attachment's owner id is the message's own id.
 */
export async function uploadTicketMessageAttachment(messageId: string, file: File): Promise<TicketAttachment> {
  const created = await apiFetch<AttachmentResponse>(`/ticket-messages/${messageId}/media`, {
    method: "POST",
    body: { mime_type: file.type, size_bytes: file.size, uploaded_from: "web" },
  });
  if (created.upload_url === undefined) {
    throw serverFailure("Missing upload URL");
  }

  let putResponse: Response;
  try {
    putResponse = await fetch(created.upload_url, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
  } catch {
    throw connectionFailure();
  }
  if (!putResponse.ok) {
    throw serverFailure(`Upload to storage failed (${putResponse.status})`);
  }

  const confirmed = await apiFetch<AttachmentResponse>(
    `/ticket-messages/${messageId}/media/${created.id}/confirm`,
    { method: "POST" },
  );
  return toAttachment(confirmed);
}
