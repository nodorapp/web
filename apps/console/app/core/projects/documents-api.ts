import { apiFetch } from "../http/client";
import { connectionFailure, serverFailure } from "../http/app-failure";

export const DOCUMENT_CATEGORIES = ["general", "legal", "technical", "administrative", "other"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface ProjectDocument {
  id: string;
  projectId: string;
  title: string;
  category: DocumentCategory;
  mediaAssetId: string;
  createdAt: string;
}

interface DocumentResponse {
  id: string;
  project_id: string;
  title: string;
  category: string;
  media_asset_id: string;
  created_at: string;
  upload_url?: string;
}

function toDocument(data: DocumentResponse): ProjectDocument {
  return {
    id: data.id,
    projectId: data.project_id,
    title: data.title,
    category: data.category as DocumentCategory,
    mediaAssetId: data.media_asset_id,
    createdAt: data.created_at,
  };
}

export async function listDocuments(projectId: string): Promise<ProjectDocument[]> {
  const data = await apiFetch<DocumentResponse[]>(`/projects/${projectId}/documents`);
  return data.map(toDocument);
}

export async function getDocumentDownloadUrl(mediaAssetId: string): Promise<string> {
  const data = await apiFetch<{ download_url: string }>(`/media/${mediaAssetId}/download-url`);
  return data.download_url;
}

/**
 * Uploads a document straight to DigitalOcean Spaces (ADR-0008), the same
 * 3-step request/PUT/confirm flow as observations' photo upload
 * (core/observations/media-api.ts) — this module doesn't import that one,
 * since a document isn't an observation's media and the two happen to share
 * only the generic upload mechanics, not a reason to couple the features.
 */
export async function uploadDocument(
  projectId: string,
  file: File,
  title: string,
  category: DocumentCategory,
): Promise<ProjectDocument> {
  const created = await apiFetch<DocumentResponse>(`/projects/${projectId}/documents`, {
    method: "POST",
    body: { title, category, mime_type: file.type, size_bytes: file.size },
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

  const confirmed = await apiFetch<DocumentResponse>(`/documents/${created.id}/confirm`, { method: "POST" });
  return toDocument(confirmed);
}
