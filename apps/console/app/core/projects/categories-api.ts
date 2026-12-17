import { apiFetch } from "../http/client";

export interface ProjectCategory {
  id: string;
  label: string;
  sortOrder: number;
}

interface CategoryResponse {
  id: string;
  label: string;
  sort_order: number;
}

function toCategory(data: CategoryResponse): ProjectCategory {
  return { id: data.id, label: data.label, sortOrder: data.sort_order };
}

/** Platform-wide (every organization sees the same list), open to any authenticated user. */
export async function listProjectCategories(): Promise<ProjectCategory[]> {
  const data = await apiFetch<CategoryResponse[]>("/project-categories");
  return data.map(toCategory).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Platform-admin only — the API re-checks this itself regardless of what the UI shows. */
export async function createProjectCategory(fields: { label: string; sortOrder: number }): Promise<ProjectCategory> {
  return toCategory(
    await apiFetch<CategoryResponse>("/project-categories", {
      method: "POST",
      body: { label: fields.label, sort_order: fields.sortOrder },
    }),
  );
}

export async function deleteProjectCategory(categoryId: string): Promise<void> {
  await apiFetch<void>(`/project-categories/${categoryId}`, { method: "DELETE" });
}
