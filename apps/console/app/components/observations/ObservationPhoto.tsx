import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { getMediaDownloadUrl } from "../../core/observations/media-api";

/**
 * The bucket is private (ADR-0008: everything goes through a presigned
 * URL, never a public CDN domain), so there's no stable `src` to put on
 * an `<img>` directly — each thumbnail fetches its own short-lived
 * download URL.
 */
export function ObservationPhoto({ mediaId, sizeClassName = "h-24 w-24" }: { mediaId: string; sizeClassName?: string }) {
  const { data: url, isError } = useQuery({
    queryKey: ["media", mediaId, "download-url"] as const,
    queryFn: () => getMediaDownloadUrl(mediaId),
    staleTime: 10 * 60 * 1000,
  });

  if (isError) {
    return (
      <div className={`flex shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-muted ${sizeClassName}`}>
        <ImageOff className="h-5 w-5" strokeWidth={2} />
      </div>
    );
  }

  return (
    <a href={url} target="_blank" rel="noreferrer" className={`block shrink-0 ${sizeClassName}`}>
      {url !== undefined ? (
        <img src={url} alt="" className={`rounded-lg border border-border object-cover ${sizeClassName}`} />
      ) : (
        <div className={`animate-pulse rounded-lg border border-border bg-bg ${sizeClassName}`} />
      )}
    </a>
  );
}
