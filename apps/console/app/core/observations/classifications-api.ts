import { apiFetch } from "../http/client";

export interface ObservationClassification {
  id: string;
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
  return { id: data.id, label: data.label, sortOrder: data.sort_order };
}

/**
 * organizationId's own classification scale if it has defined one (a
 * paid-plan feature), otherwise the platform-wide default — there's no
 * console UI yet for managing either list (no console screen manages any
 * platform-wide/master entity today; that's done out-of-band, the same
 * precedent checklist_templates' master templates already follow).
 */
export async function listClassifications(organizationId: string): Promise<ObservationClassification[]> {
  const data = await apiFetch<ClassificationResponse[]>(`/organizations/${organizationId}/observation-classifications`);
  return data.map(toClassification).sort((a, b) => a.sortOrder - b.sortOrder);
}
