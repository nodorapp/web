import { apiFetch } from "../http/client";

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
   * carry latitude/longitude; see ObservationDetail). */
  createdFrom: string;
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
  };
}

export async function listObservations(projectId: string): Promise<Observation[]> {
  const data = await apiFetch<ObservationResponse[]>(`/projects/${projectId}/observations`);
  return data.map(toObservation);
}

export async function getObservation(observationId: string): Promise<Observation> {
  return toObservation(await apiFetch<ObservationResponse>(`/observations/${observationId}`));
}

export async function createObservation(
  projectId: string,
  fields: { kind: string; comment: string; classificationId: string | null },
): Promise<Observation> {
  return toObservation(
    await apiFetch<ObservationResponse>(`/projects/${projectId}/observations`, {
      method: "POST",
      // created_from is always "web" here — an observation created through
      // this console was, by definition, not created on mobile (ADR for
      // observation classifications/created_from: it's the "proof of real
      // field work" signal for org/project admins, never caller-chosen).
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
