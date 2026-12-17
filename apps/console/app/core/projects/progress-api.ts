import { apiFetch } from "../http/client";

export interface ProgressSnapshot {
  id: string;
  recordedOn: string;
  percent: number;
}

interface ProgressSnapshotResponse {
  id: string;
  recorded_on: string;
  percent: number;
}

function toSnapshot(data: ProgressSnapshotResponse): ProgressSnapshot {
  return { id: data.id, recordedOn: data.recorded_on, percent: data.percent };
}

export async function listProgressSnapshots(projectId: string): Promise<ProgressSnapshot[]> {
  const data = await apiFetch<ProgressSnapshotResponse[]>(`/projects/${projectId}/progress`);
  return data.map(toSnapshot).sort((a, b) => a.recordedOn.localeCompare(b.recordedOn));
}

export async function addProgressSnapshot(
  projectId: string,
  fields: { recordedOn: string; percent: number },
): Promise<ProgressSnapshot> {
  return toSnapshot(
    await apiFetch<ProgressSnapshotResponse>(`/projects/${projectId}/progress`, {
      method: "POST",
      body: { recorded_on: fields.recordedOn, percent: fields.percent },
    }),
  );
}
