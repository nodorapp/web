import { apiFetch } from "../http/client";

export interface ProjectAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface ProjectSummary {
  id: string;
  organizationId: string;
  name: string;
  address: ProjectAddress | null;
  // Set only by the mobile app confirming it's physically at the project
  // site (ADR: proof of real work, the same pattern observations'
  // created_from/geolocation tagging uses) — never editable from the
  // console, which is why updateProject's fields never name these.
  latitude: number | null;
  longitude: number | null;
  locationRecordedAt: string | null;
  locationRecordedBy: string | null;
  investmentAmount: number | null;
  surfaceArea: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  categoryId: string | null;
  isFinished: boolean;
  // Set only by listDeletedProjects' response — every other read filters
  // deleted projects out server-side, so it's always null there.
  deletedAt: string | null;
}

interface AddressResponse {
  street?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
}

interface ProjectResponse {
  id: string;
  organization_id: string;
  name: string;
  address?: AddressResponse;
  latitude?: number;
  longitude?: number;
  location_recorded_at?: string;
  location_recorded_by?: string;
  investment_amount?: number;
  surface_area?: number;
  started_at?: string;
  finished_at?: string;
  category_id?: string;
  is_finished: boolean;
  deleted_at?: string;
}

function toProject(data: ProjectResponse): ProjectSummary {
  return {
    id: data.id,
    organizationId: data.organization_id,
    name: data.name,
    address:
      data.address !== undefined
        ? {
            street: data.address.street ?? "",
            city: data.address.city ?? "",
            state: data.address.state ?? "",
            postalCode: data.address.postal_code ?? "",
            country: data.address.country ?? "",
          }
        : null,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    locationRecordedAt: data.location_recorded_at ?? null,
    locationRecordedBy: data.location_recorded_by ?? null,
    investmentAmount: data.investment_amount ?? null,
    surfaceArea: data.surface_area ?? null,
    startedAt: data.started_at ?? null,
    finishedAt: data.finished_at ?? null,
    categoryId: data.category_id ?? null,
    isFinished: data.is_finished,
    deletedAt: data.deleted_at ?? null,
  };
}

export async function listProjects(organizationId: string): Promise<ProjectSummary[]> {
  const data = await apiFetch<ProjectResponse[]>(`/organizations/${organizationId}/projects`);
  return data.map(toProject);
}

export async function getProject(projectId: string): Promise<ProjectSummary> {
  return toProject(await apiFetch<ProjectResponse>(`/projects/${projectId}`));
}

export async function createProject(
  organizationId: string,
  fields: { name: string; categoryId?: string | null },
): Promise<ProjectSummary> {
  return toProject(
    await apiFetch<ProjectResponse>(`/organizations/${organizationId}/projects`, {
      method: "POST",
      body: { name: fields.name, category_id: fields.categoryId ?? null },
    }),
  );
}

/**
 * `PATCH /projects/{id}` only writes the columns this body actually names
 * (ADR fix: it used to replace the whole record, silently wiping address/
 * dates on every call) — so this sends exactly the fields the overview
 * form edits, and deliberately never includes `latitude`/`longitude`:
 * those are mobile-only (location confirmation is proof the project was
 * physically visited), and omitting the keys entirely is what keeps the
 * API from touching them.
 */
export async function updateProject(
  projectId: string,
  fields: {
    name: string;
    isFinished: boolean;
    address: ProjectAddress | null;
    investmentAmount: number | null;
    surfaceArea: number | null;
    startedAt: string | null;
    finishedAt: string | null;
    categoryId: string | null;
  },
): Promise<ProjectSummary> {
  return toProject(
    await apiFetch<ProjectResponse>(`/projects/${projectId}`, {
      method: "PATCH",
      body: {
        name: fields.name,
        is_finished: fields.isFinished,
        address: fields.address !== null ? { street: fields.address.street, city: fields.address.city, state: fields.address.state, postal_code: fields.address.postalCode, country: fields.address.country } : null,
        investment_amount: fields.investmentAmount,
        surface_area: fields.surfaceArea,
        started_at: fields.startedAt,
        finished_at: fields.finishedAt,
        category_id: fields.categoryId,
      },
    }),
  );
}

export async function deleteProject(projectId: string): Promise<void> {
  await apiFetch<void>(`/projects/${projectId}`, { method: "DELETE" });
}

/**
 * Lists organizationId's soft-deleted projects still inside the 30-day
 * restore window (older deletions aren't returned at all — the server
 * excludes them, not this client).
 */
export async function listDeletedProjects(organizationId: string): Promise<ProjectSummary[]> {
  const data = await apiFetch<ProjectResponse[]>(`/organizations/${organizationId}/projects/deleted`);
  return data.map(toProject);
}

/**
 * Undoes deleteProject. The server enforces the plan gate (Pro/Business
 * only, 402) and the 30-day window (410) — this call surfaces whatever
 * it says rather than checking either proactively.
 */
export async function restoreProject(projectId: string): Promise<ProjectSummary> {
  return toProject(await apiFetch<ProjectResponse>(`/projects/${projectId}/restore`, { method: "POST" }));
}
