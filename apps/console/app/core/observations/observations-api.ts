import i18next from "../i18n/i18n";
import { apiFetch } from "../http/client";

// Matches the API's observations.kind CHECK constraint (api/internal/
// observations/domain.go). Never picked directly by a person: an
// observation with at least one photo *is* a photo report, one with none
// is a field note — the same "derive it from whether a photo was
// attached" rule mobile's ObservationFormScreen uses, not a choice this
// console asks for separately.
export const ObservationKind = {
  FieldNote: "field_note",
  PhotoReport: "photo_report",
} as const;

export interface Observation {
  id: string;
  projectId: string;
  sequenceNumber: number;
  kind: string;
  comment: string;
  classificationId: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  isHidden: boolean;
  /** "web" or "mobile" — which client created it, the signal an org/project
   * admin uses to tell a desk entry from real field work (mobile ones also
   * carry latitude/longitude). */
  createdFrom: string;
  createdBy: string;
  createdAt: string;
}

interface ObservationResponse {
  id: string;
  project_id: string;
  sequence_number: number;
  kind: string;
  comment?: string;
  classification_id?: string;
  latitude?: number;
  longitude?: number;
  status: string;
  is_hidden: boolean;
  created_from: string;
  created_by: string;
  created_at: string;
}

function toObservation(data: ObservationResponse): Observation {
  return {
    id: data.id,
    projectId: data.project_id,
    sequenceNumber: data.sequence_number,
    kind: data.kind,
    comment: data.comment ?? "",
    classificationId: data.classification_id ?? null,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    status: data.status,
    isHidden: data.is_hidden,
    createdFrom: data.created_from,
    createdBy: data.created_by,
    createdAt: data.created_at,
  };
}

export async function listObservations(projectId: string): Promise<Observation[]> {
  const data = await apiFetch<ObservationResponse[]>(`/projects/${projectId}/observations`);
  return data.map(toObservation);
}

export async function createObservation(
  projectId: string,
  fields: { kind: string; comment: string; classificationId: string | null },
): Promise<Observation> {
  return toObservation(
    await apiFetch<ObservationResponse>(`/projects/${projectId}/observations`, {
      method: "POST",
      // created_from is always "web" here — an observation created through
      // this console was, by definition, not created on mobile; it's the
      // "proof of real field work" signal for org/project admins, never
      // caller-chosen.
      body: {
        kind: fields.kind,
        comment: fields.comment,
        classification_id: fields.classificationId,
        created_from: "web",
      },
    }),
  );
}

export async function updateObservation(
  observationId: string,
  fields: { comment: string; classificationId: string | null },
): Promise<Observation> {
  return toObservation(
    await apiFetch<ObservationResponse>(`/observations/${observationId}`, {
      method: "PATCH",
      body: { comment: fields.comment, classification_id: fields.classificationId },
    }),
  );
}

export async function hideObservation(observationId: string): Promise<void> {
  await apiFetch<void>(`/observations/${observationId}`, { method: "DELETE" });
}

/** Enqueues an observations_pdf_export job (ADR-0044) for this project's
 * observation log — just observationIds if given (console's own
 * selection UI), or the whole log if it's empty. idempotency_key is
 * generated here (not server-side) so a retried click reuses the same
 * key instead of double-enqueuing. */
export async function exportObservationsPDF(
  projectId: string,
  observationIds: string[] = [],
): Promise<{ jobId: string }> {
  const data = await apiFetch<{ job_id: string }>(`/projects/${projectId}/observations/export`, {
    method: "POST",
    body: {
      idempotency_key: crypto.randomUUID(),
      observation_ids: observationIds,
      locale: i18next.language,
    },
  });
  return { jobId: data.job_id };
}
