import { apiFetch } from "../http/client";

export interface CheckReportItem {
  id: string;
  concept: string;
  passes: boolean | null;
  comment: string;
}

/** A filled (or in-progress) instance of a checklist template — a "check
 * report" (user-facing term; `checklists` in the API/DB). Cloned from the
 * template at creation time, so later template edits never affect it. */
export interface CheckReport {
  id: string;
  projectId: string;
  checklistTemplateId: string;
  version: number;
  isCurrent: boolean;
  location: string;
  isFinished: boolean;
  items: CheckReportItem[];
}

interface CheckReportItemResponse {
  id: string;
  concept: string;
  passes: boolean | null;
  comment?: string;
}

interface CheckReportResponse {
  id: string;
  project_id: string;
  checklist_template_id: string;
  version: number;
  is_current: boolean;
  location?: string;
  is_finished: boolean;
  items?: CheckReportItemResponse[];
}

function toCheckReport(data: CheckReportResponse): CheckReport {
  return {
    id: data.id,
    projectId: data.project_id,
    checklistTemplateId: data.checklist_template_id,
    version: data.version,
    isCurrent: data.is_current,
    location: data.location ?? "",
    isFinished: data.is_finished,
    items: (data.items ?? []).map((i) => ({ id: i.id, concept: i.concept, passes: i.passes, comment: i.comment ?? "" })),
  };
}

export async function listCheckReports(projectId: string): Promise<CheckReport[]> {
  const data = await apiFetch<CheckReportResponse[]>(`/projects/${projectId}/checklists`);
  return data.map(toCheckReport);
}

export async function getCheckReport(checkReportId: string): Promise<CheckReport> {
  return toCheckReport(await apiFetch<CheckReportResponse>(`/checklists/${checkReportId}`));
}

export async function createCheckReport(
  projectId: string,
  fields: { checklistTemplateId: string; location: string },
): Promise<CheckReport> {
  return toCheckReport(
    await apiFetch<CheckReportResponse>(`/projects/${projectId}/checklists`, {
      method: "POST",
      body: { checklist_template_id: fields.checklistTemplateId, location: fields.location },
    }),
  );
}

export async function fillCheckReportItem(
  checkReportId: string,
  itemId: string,
  fields: { passes: boolean | null; comment: string },
): Promise<CheckReportItem> {
  const data = await apiFetch<CheckReportItemResponse>(`/checklists/${checkReportId}/items/${itemId}`, {
    method: "PATCH",
    body: { passes: fields.passes, comment: fields.comment },
  });
  return { id: data.id, concept: data.concept, passes: data.passes, comment: data.comment ?? "" };
}

export async function finishCheckReport(checkReportId: string): Promise<void> {
  await apiFetch<void>(`/checklists/${checkReportId}/finish`, { method: "POST" });
}
