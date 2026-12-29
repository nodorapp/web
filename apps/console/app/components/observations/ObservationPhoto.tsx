import { useQuery } from "@tanstack/react-query";
import { ImageOff, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getMediaDownloadUrl } from "../../core/observations/media-api";

/**
 * The bucket is private (ADR-0008: everything goes through a presigned
 * URL, never a public CDN domain), so there's no stable `src` to put on
 * an `<img>` directly — each thumbnail fetches its own short-lived
 * download URL.
 *
 * latitude/longitude are null whenever mobile didn't capture GPS at
 * upload time, OR the org's plan lacks the photo_location feature (the
 * API itself redacts them for a Free-plan org) — either way, null just
 * means "don't show a pin", no separate entitlement check needed here.
 */
export function ObservationPhoto({
  mediaId,
  latitude = null,
  longitude = null,
  sizeClassName = "h-24 w-24",
}: {
  mediaId: string;
  latitude?: number | null;
  longitude?: number | null;
  sizeClassName?: string;
}) {
  const { t } = useTranslation();
  const { data: url, isError } = useQuery({
    queryKey: ["media", mediaId, "download-url"] as const,
    queryFn: () => getMediaDownloadUrl(mediaId),
    staleTime: 10 * 60 * 1000,
  });
  const hasLocation = latitude !== null && longitude !== null;

  if (isError) {
    return (
      <div className={`flex shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-muted ${sizeClassName}`}>
        <ImageOff className="h-5 w-5" strokeWidth={2} />
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`relative block shrink-0 ${sizeClassName}`}
      title={hasLocation ? t("observations.coordinates", { lat: latitude.toFixed(5), lng: longitude.toFixed(5) }) : undefined}
    >
      {url !== undefined ? (
        // These are full-resolution originals (no server-side thumbnail
        // exists yet) — on a long observations list that's dozens of
        // multi-MB fetches at once without `loading="lazy"`, since a
        // plain `src` downloads as soon as it's in the DOM, on- or
        // off-screen.
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          className={`rounded-lg border border-border object-cover ${sizeClassName}`}
        />
      ) : (
        <div className={`animate-pulse rounded-lg border border-border bg-bg ${sizeClassName}`} />
      )}
      {hasLocation && (
        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white">
          <MapPin className="h-3 w-3" strokeWidth={2} />
        </span>
      )}
    </a>
  );
}
