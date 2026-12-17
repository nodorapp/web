import { apiFetch } from "../http/client";
import { connectionFailure, serverFailure } from "../http/app-failure";

export interface MediaAsset {
  id: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
}

interface MediaAssetResponse {
  id: string;
  owner_type: string;
  owner_id: string;
  mime_type: string;
  size_bytes: number;
  status: string;
  upload_url?: string;
}

function toMediaAsset(data: MediaAssetResponse): MediaAsset {
  return { id: data.id, mimeType: data.mime_type, sizeBytes: data.size_bytes, status: data.status };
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
