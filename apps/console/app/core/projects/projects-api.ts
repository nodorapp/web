import { apiFetch } from "../http/client";

export interface ProjectSummary {
  id: string;
  organizationId: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  investmentAmount: number | null;
  surfaceArea: number | null;
  isFinished: boolean;
}

interface ProjectResponse {
  id: string;
  organization_id: string;
  name: string;
  latitude?: number;
  longitude?: number;
  investment_amount?: number;
  surface_area?: number;
  is_finished: boolean;
}

function toProject(data: ProjectResponse): ProjectSummary {
  return {
    id: data.id,
    organizationId: data.organization_id,
    name: data.name,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    investmentAmount: data.investment_amount ?? null,
    surfaceArea: data.surface_area ?? null,
    isFinished: data.is_finished,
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
  fields: { name: string },
): Promise<ProjectSummary> {
  return toProject(
    await apiFetch<ProjectResponse>(`/organizations/${organizationId}/projects`, {
      method: "POST",
      body: { name: fields.name },
    }),
  );
}

/**
 * `PATCH /projects/{id}` replaces the whole record (it has no PATCH-style
 * partial-update semantics), so this always resends every field — the
 * caller passes a full `ProjectSummary` (typically the one just read) and
 * only `name`/`isFinished` are meant to actually change in this phase's
 * UI. Same workaround as `updateMyProfile` (ADR-0037), for the same
 * reason: resending unrelated fields unchanged beats the console
 * silently nulling out location/investment data the mobile field app
 * captured.
 */
export async function updateProject(
  projectId: string,
  fields: ProjectSummary,
): Promise<ProjectSummary> {
  return toProject(
    await apiFetch<ProjectResponse>(`/projects/${projectId}`, {
      method: "PATCH",
      body: {
        name: fields.name,
        latitude: fields.latitude,
        longitude: fields.longitude,
        investment_amount: fields.investmentAmount,
        surface_area: fields.surfaceArea,
        is_finished: fields.isFinished,
      },
    }),
  );
}

export async function deleteProject(projectId: string): Promise<void> {
  await apiFetch<void>(`/projects/${projectId}`, { method: "DELETE" });
}
