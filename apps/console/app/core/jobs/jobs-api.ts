import { apiFetch } from "../http/client";

/** A background job's status (ADR-0044) — generic, job-type-agnostic: any
 * feature that enqueues one (currently only checklist PDF export) polls
 * and downloads it through this same shape. */
export interface Job {
  id: string;
  status: "queued" | "processing" | "completed" | "failed";
  errorMessage: string;
}

interface JobResponse {
  id: string;
  status: Job["status"];
  error_message?: string;
}

function toJob(data: JobResponse): Job {
  return { id: data.id, status: data.status, errorMessage: data.error_message ?? "" };
}

export async function getJob(jobId: string): Promise<Job> {
  return toJob(await apiFetch<JobResponse>(`/jobs/${jobId}`));
}

export async function getJobDownloadUrl(jobId: string): Promise<string> {
  const data = await apiFetch<{ download_url: string }>(`/jobs/${jobId}/download`);
  return data.download_url;
}
