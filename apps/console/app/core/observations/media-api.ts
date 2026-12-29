import { apiFetch } from "../http/client";
import { connectionFailure, serverFailure } from "../http/app-failure";

export interface MediaAsset {
  id: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  /** Present only if mobile captured GPS at upload time AND the org's
   * plan has the photo_location feature (Pro/Business) — the API itself
   * redacts these for a Free-plan org, so there's no separate
   * entitlement check to do here: absent just means "don't show it". */
  latitude: number | null;
  longitude: number | null;
  /** The media_thumbnail_generate job (ADR-0044) that produces a small
   * rendition of this photo — null until ConfirmObservationMediaUpload
   * enqueues one (never set for a non-image mime type). Poll it the same
   * way any other job is polled (GET /jobs/{id}, then /jobs/{id}/download)
   * to get a thumbnail URL instead of the full-resolution original. */
  thumbnailJobId: string | null;
}

interface MediaAssetResponse {
  id: string;
  owner_type: string;
  owner_id: string;
  mime_type: string;
  size_bytes: number;
  status: string;
  upload_url?: string;
  // The API always sends this key (no `omitempty` on the Go side, unlike
  // observations' own latitude/longitude) — `null`, not absent, is how a
  // redacted or never-captured location actually arrives on the wire.
  latitude?: number | null;
  longitude?: number | null;
  thumbnail_job_id?: string | null;
}

function toMediaAsset(data: MediaAssetResponse): MediaAsset {
  return {
    id: data.id,
    mimeType: data.mime_type,
    sizeBytes: data.size_bytes,
    status: data.status,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    thumbnailJobId: data.thumbnail_job_id ?? null,
  };
}

export async function listObservationMedia(observationId: string): Promise<MediaAsset[]> {
  const data = await apiFetch<MediaAssetResponse[]>(`/observations/${observationId}/media`);
  return data.map(toMediaAsset);
}

export async function getMediaDownloadUrl(mediaId: string): Promise<string> {
  const data = await apiFetch<{ download_url: string }>(`/media/${mediaId}/download-url`);
  return data.download_url;
}

/**
 * Uploads a photo straight to DigitalOcean Spaces (ADR-0008): request a
 * presigned PUT URL, send the file's bytes directly to Spaces (never
 * through this backend), then confirm so the asset's status flips from
 * "pending" to "available". Mirrors mobile's own 3-step upload flow —
 * this is the console's first screen to need it, there being no
 * precedent elsewhere in this codebase to follow instead.
 */
export async function uploadObservationPhoto(observationId: string, file: File): Promise<MediaAsset> {
  const created = await apiFetch<MediaAssetResponse>(`/observations/${observationId}/media`, {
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

  const confirmed = await apiFetch<MediaAssetResponse>(`/media/${created.id}/confirm`, { method: "POST" });
  return toMediaAsset(confirmed);
}
