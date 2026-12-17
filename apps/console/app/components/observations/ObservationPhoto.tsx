import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { getMediaDownloadUrl } from "../../core/observations/media-api";

/**
 * The bucket is private (ADR-0008: everything goes through a presigned
 * URL, never a public CDN domain), so there's no stable `src` to put on
 * an `<img>` directly — each thumbnail fetches its own short-lived
 * download URL.
 */
export function ObservationPhoto({ mediaId }: { mediaId: string }) {
  const { data: url, isError } = useQuery({
    queryKey: ["media", mediaId, "download-url"] as const,
    queryFn: () => getMediaDownloadUrl(mediaId),
    staleTime: 10 * 60 * 1000,
  });

  if (isError) {
    return (
      <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-border bg-bg text-muted">
        <ImageOff className="h-5 w-5" strokeWidth={2} />
      </div>
    );
  }

  return (
    <a href={url} target="_blank" rel="noreferrer" className="block h-24 w-24 shrink-0">
      {url !== undefined ? (
        <img src={url} alt="" className="h-24 w-24 rounded-lg border border-border object-cover" />
      ) : (
        <div className="h-24 w-24 animate-pulse rounded-lg border border-border bg-bg" />
      )}
    </a>
  );
}
