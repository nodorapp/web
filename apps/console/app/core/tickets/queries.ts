import { queryOptions } from "@tanstack/react-query";
import { getTicket, listTicketMessageMedia, listTicketMessages, listTickets } from "./tickets-api";

export const ticketsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "tickets"] as const,
    queryFn: () => listTickets(organizationId),
  });

export const ticketQuery = (ticketId: string) =>
  queryOptions({
    queryKey: ["tickets", ticketId] as const,
    queryFn: () => getTicket(ticketId),
  });

export const ticketMessagesQuery = (ticketId: string) =>
  queryOptions({
    queryKey: ["tickets", ticketId, "messages"] as const,
    queryFn: () => listTicketMessages(ticketId),
  });

export const ticketMessageMediaQuery = (messageId: string) =>
  queryOptions({
    queryKey: ["ticket-messages", messageId, "media"] as const,
    queryFn: () => listTicketMessageMedia(messageId),
  });
