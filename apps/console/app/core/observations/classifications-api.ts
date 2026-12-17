import { apiFetch } from "../http/client";

export interface ObservationClassification {
  id: string;
  /** null = platform-wide default, not this organization's own. */
  organizationId: string | null;
  label: string;
  sortOrder: number;
}

interface ClassificationResponse {
  id: string;
  organization_id?: string;
  label: string;
  sort_order: number;
}

function toClassification(data: ClassificationResponse): ObservationClassification {
  return { id: data.id, organizationId: data.organization_id ?? null, label: data.label, sortOrder: data.sort_order };
}

/**
 * organizationId's own classification scale if it has defined one,
 * otherwise the platform-wide default every organization starts with.
 * Free for every organization for now (no plan gate yet — see
 * observations.Service.requireClassificationManage on the API side).
 */
export async function listClassifications(organizationId: string): Promise<ObservationClassification[]> {
  const data = await apiFetch<ClassificationResponse[]>(`/organizations/${organizationId}/observation-classifications`);
  return data.map(toClassification).sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function createClassification(
  organizationId: string,
  fields: { label: string; sortOrder: number },
): Promise<ObservationClassification> {
  return toClassification(
    await apiFetch<ClassificationResponse>("/observation-classifications", {
      method: "POST",
      body: { organization_id: organizationId, label: fields.label, sort_order: fields.sortOrder },
    }),
  );
}

export async function deleteClassification(classificationId: string): Promise<void> {
  await apiFetch<void>(`/observation-classifications/${classificationId}`, { method: "DELETE" });
}
