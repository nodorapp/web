import i18next from "../i18n/i18n";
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
  /** Always accurate, even from listCheckReports (which omits `items` to
   * stay light, so `items.length` is always 0 there — use these instead).
   * checkedCount (pass or fail chosen) is completion progress;
   * passedCount is compliance — a finished report can have
   * checkedCount === itemCount with passedCount lower, so showing one
   * number for both would read as "fully compliant" when it isn't. */
  itemCount: number;
  checkedCount: number;
  passedCount: number;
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
  item_count: number;
  checked_count: number;
  passed_count: number;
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
    itemCount: data.item_count,
    checkedCount: data.checked_count,
    passedCount: data.passed_count,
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

/** Enqueues a checklist_pdf_export job (ADR-0044) for this check report.
 * idempotency_key is generated here (not server-side) so a retried click
 * reuses the same key instead of double-enqueuing. */
export async function exportCheckReportPDF(checkReportId: string): Promise<{ jobId: string }> {
  const data = await apiFetch<{ job_id: string }>(`/checklists/${checkReportId}/export`, {
    method: "POST",
    body: { idempotency_key: crypto.randomUUID(), locale: i18next.language },
  });
  return { jobId: data.job_id };
}
