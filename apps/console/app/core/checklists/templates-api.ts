import { apiFetch } from "../http/client";

export interface ChecklistTemplate {
  id: string;
  /** null = a platform-owned master template — editable here only by a
   * platform admin (checklist-template-detail.tsx), read-only for everyone
   * else. */
  organizationId: string | null;
  rootUuid: string;
  version: number;
  isCurrent: boolean;
  name: string;
  norm: string;
  isMaster: boolean;
  isArchived: boolean;
  items: string[];
  /** Always accurate, even from listTemplates (which omits `items` to
   * stay light, so `items.length` is always 0 there — use this instead). */
  itemCount: number;
}

interface TemplateResponse {
  id: string;
  organization_id?: string;
  root_uuid: string;
  version: number;
  is_current: boolean;
  name: string;
  norm?: string;
  is_master: boolean;
  is_archived: boolean;
  items?: string[];
  item_count: number;
}

function toTemplate(data: TemplateResponse): ChecklistTemplate {
  return {
    id: data.id,
    organizationId: data.organization_id ?? null,
    rootUuid: data.root_uuid,
    version: data.version,
    isCurrent: data.is_current,
    name: data.name,
    norm: data.norm ?? "",
    isMaster: data.is_master,
    isArchived: data.is_archived,
    items: data.items ?? [],
    itemCount: data.item_count,
  };
}

/** organizationId's own current templates plus every master (platform) template. */
export async function listTemplates(organizationId: string): Promise<ChecklistTemplate[]> {
  const data = await apiFetch<TemplateResponse[]>(`/organizations/${organizationId}/checklist-templates`);
  return data.map(toTemplate);
}

export async function getTemplate(templateId: string): Promise<ChecklistTemplate> {
  return toTemplate(await apiFetch<TemplateResponse>(`/checklist-templates/${templateId}`));
}

/**
 * organizationId is null to create a platform-wide master template
 * instead of one of organizationId's own — the API itself requires
 * platform-admin access for that (checklists.Service.requireTemplateManage),
 * so the console only offers the option to an admin.
 */
export async function createTemplate(
  organizationId: string | null,
  fields: { name: string; norm: string; items: string[] },
): Promise<ChecklistTemplate> {
  return toTemplate(
    await apiFetch<TemplateResponse>("/checklist-templates", {
      method: "POST",
      body: { organization_id: organizationId, name: fields.name, norm: fields.norm, items: fields.items },
    }),
  );
}

/**
 * Edits create the template's next version (ADR-0027) — this returns a
 * NEW template id, not the same one updated in place; the caller should
 * navigate to it.
 */
export async function updateTemplate(
  templateId: string,
  fields: { name: string; norm: string; items: string[] },
): Promise<ChecklistTemplate> {
  return toTemplate(
    await apiFetch<TemplateResponse>(`/checklist-templates/${templateId}`, {
      method: "PATCH",
      body: { name: fields.name, norm: fields.norm, items: fields.items },
    }),
  );
}

export async function archiveTemplate(templateId: string): Promise<void> {
  await apiFetch<void>(`/checklist-templates/${templateId}`, { method: "DELETE" });
}
