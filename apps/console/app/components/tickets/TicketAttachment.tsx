import { useQuery } from "@tanstack/react-query";
import { Download, FileText, ImageOff } from "lucide-react";
import { getTicketAttachmentDownloadUrl } from "../../core/tickets/tickets-api";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * One message attachment, rendered as an image thumbnail or a generic
 * file chip depending on `mimeType` — the bucket is private (ADR-0008),
 * so like ObservationPhoto this fetches its own short-lived download
 * URL rather than using a stable `src`.
 */
export function TicketAttachment({ mediaId, mimeType, sizeBytes }: { mediaId: string; mimeType: string; sizeBytes: number }) {
  const { data: url, isError } = useQuery({
    queryKey: ["ticket-media", mediaId, "download-url"] as const,
    queryFn: () => getTicketAttachmentDownloadUrl(mediaId),
    staleTime: 10 * 60 * 1000,
  });

  const isImage = mimeType.startsWith("image/");

  if (isImage) {
    if (isError) {
      return (
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-muted">
          <ImageOff className="h-5 w-5" strokeWidth={2} />
        </div>
      );
    }
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block h-20 w-20 shrink-0">
        {url !== undefined ? (
          // Full-resolution original, same as ObservationPhoto — `loading="lazy"`
          // keeps a long thread from downloading every attachment at once.
          <img
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-20 w-20 rounded-lg border border-border object-cover"
          />
        ) : (
          <div className="h-20 w-20 animate-pulse rounded-lg border border-border bg-bg" />
        )}
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-disabled={url === undefined}
      className="flex shrink-0 items-center gap-2 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs text-fg transition-colors hover:border-primary/40"
    >
      <FileText className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />
      <span>{sizeBytes > 0 ? formatFileSize(sizeBytes) : ""}</span>
      <Download className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={2} />
    </a>
  );
}
