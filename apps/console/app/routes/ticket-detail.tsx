import { useQuery } from "@tanstack/react-query";
import { LifeBuoy, Paperclip, Send, X } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { TicketAttachment } from "../components/tickets/TicketAttachment";
import { requireAuth } from "../core/auth/guards";
import { formatRelativeTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { orgMembersQuery } from "../core/organizations/queries";
import { ticketMessageMediaQuery, ticketMessagesQuery, ticketQuery, ticketsQuery } from "../core/tickets/queries";
import {
  closeTicket,
  createTicketMessage,
  uploadTicketMessageAttachment,
  type TicketMessage,
} from "../core/tickets/tickets-api";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/ticket-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Ticket — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [ticket, messages, members] = await Promise.all([
    queryClient.ensureQueryData(ticketQuery(params.ticketId)),
    queryClient.ensureQueryData(ticketMessagesQuery(params.ticketId)),
    queryClient.ensureQueryData(orgMembersQuery(params.orgId)),
  ]);
  return { ticket, messages, members };
}

function initials(label: string): string {
  return label.trim().slice(0, 1).toUpperCase() || "?";
}

function MessageBubble({
  message,
  authorName,
  isSupport,
  timezone,
  locale,
}: {
  message: TicketMessage;
  authorName: string;
  isSupport: boolean;
  timezone: string;
  locale: string;
}) {
  const { data: attachments } = useQuery(ticketMessageMediaQuery(message.id));

  return (
    <li className={`flex gap-2.5 ${isSupport ? "flex-row-reverse" : ""}`}>
      <div
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
          isSupport ? "bg-primary text-white" : "bg-bg text-muted"
        }`}
      >
        {isSupport ? <LifeBuoy className="h-3.5 w-3.5" strokeWidth={2} /> : initials(authorName)}
      </div>
      <div className={`max-w-[75%] ${isSupport ? "items-end text-right" : "items-start text-left"} flex flex-col`}>
        <span className="flex items-center gap-1.5 px-0.5 text-xs text-muted">
          <span className="font-medium text-fg">{authorName}</span>
          <span>&middot;</span>
          <span>{formatRelativeTime(message.createdAt, timezone, locale)}</span>
        </span>
        <div
          className={`mt-1 whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
            isSupport
              ? "rounded-tr-sm bg-primary text-white"
              : "rounded-tl-sm border border-border bg-surface text-fg"
          }`}
        >
          {message.message}
        </div>
        {attachments !== undefined && attachments.length > 0 && (
          <div className={`mt-1.5 flex flex-wrap gap-1.5 ${isSupport ? "justify-end" : "justify-start"}`}>
            {attachments.map((a) => (
              <TicketAttachment key={a.id} mediaId={a.id} mimeType={a.mimeType} sizeBytes={a.sizeBytes} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

export default function TicketDetail({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const { orgId, ticketId } = params;
  const timezone = useTimezone();
  const { data: ticket } = useQuery({ ...ticketQuery(ticketId), initialData: loaderData.ticket });
  const { data: messages } = useQuery({ ...ticketMessagesQuery(ticketId), initialData: loaderData.messages });
  const { data: members } = useQuery({ ...orgMembersQuery(orgId), initialData: loaderData.members });

  const memberNames = new Map(members.map((m) => [m.userId, m.name !== "" ? m.name : m.email]));

  const [reply, setReply] = useState("");
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const toast = useToast();
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handlePickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setStagedFiles((current) => [...current, ...Array.from(e.target.files ?? [])]);
    e.target.value = "";
  }

  function removeStagedFile(index: number) {
    setStagedFiles((current) => current.filter((_, i) => i !== index));
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (reply.trim() === "") return;
    setIsSending(true);
    try {
      const created = await createTicketMessage(ticketId, reply.trim());
      // Attachments can only go on a message that already exists (its id
      // is the attachment's owner), so upload after creating, the same
      // order observations-list.tsx uses for a new observation's photos.
      for (const file of stagedFiles) {
        await uploadTicketMessageAttachment(created.id, file);
      }
      setReply("");
      setStagedFiles([]);
      await queryClient.invalidateQueries({ queryKey: ticketMessagesQuery(ticketId).queryKey });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSending(false);
    }
  }

  async function handleClose() {
    setIsCloseConfirmOpen(false);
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
      <Link to={`/orgs/${orgId}/tickets`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("tickets.title")}
      </Link>

      <div className="mt-2 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-xl font-semibold tracking-tight text-fg">{ticket.title}</h1>
          <Badge variant={ticket.isClosed ? "neutral" : "primary"}>
            {ticket.isClosed ? t("tickets.closed") : t("tickets.open")}
          </Badge>
        </div>
        {!ticket.isClosed && (
          <Button type="button" variant="secondary" disabled={isClosing} onClick={() => setIsCloseConfirmOpen(true)}>
            {t("tickets.closeTicket")}
          </Button>
        )}
      </div>

      <ul className="mt-6 max-w-2xl space-y-4">
        {messages.map((message) => {
          const authorName = memberNames.get(message.authorId);
          return (
            <MessageBubble
              key={message.id}
              message={message}
              authorName={authorName ?? t("tickets.supportAuthor")}
              isSupport={message.isFromPlatformAdmin}
              timezone={timezone}
              locale={i18n.language}
            />
          );
        })}
        {messages.length === 0 && <p className="text-sm text-muted">{t("tickets.noMessagesYet")}</p>}
      </ul>

      {!ticket.isClosed && (
        <form
          onSubmit={(e) => void handleSend(e)}
          className="mt-6 max-w-2xl space-y-2 rounded-xl border border-border bg-surface p-3 shadow-sm"
        >
          {stagedFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {stagedFiles.map((file, index) => (
                <span
                  key={`${file.name}-${index}`}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-bg px-2.5 py-1 text-xs text-fg"
                >
                  <span className="max-w-[12rem] truncate">{file.name}</span>
                  <button type="button" onClick={() => removeStagedFile(index)} aria-label={t("common.remove")}>
                    <X className="h-3 w-3 text-muted hover:text-fg" strokeWidth={2} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder={t("tickets.messagePlaceholder")}
            rows={2}
            className="block w-full resize-none rounded-md border-0 bg-transparent px-1 text-sm text-fg placeholder:text-muted focus:outline-none"
          />
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted transition-colors hover:text-fg"
            >
              <Paperclip className="h-3.5 w-3.5" strokeWidth={2} />
              {t("tickets.attachFiles")}
            </button>
            <input ref={fileInputRef} type="file" multiple onChange={handlePickFiles} className="hidden" />
            <Button type="submit" disabled={isSending || reply.trim() === ""}>
              <Send className="h-3.5 w-3.5" strokeWidth={2} />
              {t("tickets.send")}
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={isCloseConfirmOpen}
        title={t("tickets.closeConfirmTitle")}
        description={t("tickets.closeConfirmDescription")}
        confirmLabel={t("tickets.closeTicket")}
        cancelLabel={t("common.cancel")}
        onConfirm={() => void handleClose()}
        onCancel={() => setIsCloseConfirmOpen(false)}
      />
    </div>
  );
}
