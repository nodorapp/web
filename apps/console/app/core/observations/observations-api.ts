import { apiFetch } from "../http/client";

export interface Observation {
  id: string;
  projectId: string;
  sequenceNumber: number;
  kind: string;
  comment: string;
  classification: number | null;
  status: string;
  isHidden: boolean;
}

interface ObservationResponse {
  id: string;
  project_id: string;
  sequence_number: number;
  kind: string;
  comment?: string;
  classification?: number;
  status: string;
  is_hidden: boolean;
}

function toObservation(data: ObservationResponse): Observation {
  return {
    id: data.id,
    projectId: data.project_id,
    sequenceNumber: data.sequence_number,
    kind: data.kind,
    comment: data.comment ?? "",
    classification: data.classification ?? null,
    status: data.status,
    isHidden: data.is_hidden,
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
  fields: { kind: string; comment: string },
): Promise<Observation> {
  return toObservation(
    await apiFetch<ObservationResponse>(`/projects/${projectId}/observations`, {
      method: "POST",
      body: { kind: fields.kind, comment: fields.comment },
    }),
  );
}

export async function updateObservation(observationId: string, comment: string): Promise<Observation> {
  return toObservation(
    await apiFetch<ObservationResponse>(`/observations/${observationId}`, {
      method: "PATCH",
      body: { comment },
    }),
  );
}

export async function hideObservation(observationId: string): Promise<void> {
  await apiFetch<void>(`/observations/${observationId}`, { method: "DELETE" });
}
