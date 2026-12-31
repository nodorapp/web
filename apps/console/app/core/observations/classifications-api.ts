import { apiFetch } from "../http/client";

export interface ObservationClassification {
  id: string;
  /** null = platform-wide default, not this organization's own. */
  organizationId: string | null;
  label: string;
  sortOrder: number;
  // Set only for one of the platform's five original seeded
  // classifications (migration 00027's backfill) — see
  // core/observations/classification-labels.ts's
  // translateClassificationLabel, which uses this to show a translated
  // label instead of the raw (English) one above, in any supported
  // language.
  slug?: string;
}

interface ClassificationResponse {
  id: string;
  organization_id?: string;
  label: string;
  sort_order: number;
  slug?: string;
}

function toClassification(data: ClassificationResponse): ObservationClassification {
  return {
    id: data.id,
    organizationId: data.organization_id ?? null,
    label: data.label,
    sortOrder: data.sort_order,
    slug: data.slug,
  };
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

/** organizationId null creates a platform-wide classification (every
 * organization's default) instead of this one's own — platform-admin
 * only, the same organizationID: *string == nil path
 * requireClassificationManage already gates CreateClassification on. */
export async function createClassification(
  organizationId: string | null,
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
