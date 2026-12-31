import i18next from "../i18n/i18n";
import { apiFetch } from "../http/client";

export interface MinutePoint {
  point: string;
  conclusion: string;
}

export interface MinuteParticipant {
  userId: string;
  email: string;
  name: string;
  organizationId: string;
  signed: boolean;
}

export interface Minute {
  id: string;
  projectId: string;
  version: number;
  isCurrent: boolean;
  topic: string;
  isFinished: boolean;
  points: MinutePoint[];
  participants: MinuteParticipant[];
  /** Always accurate, even from listMinutes (which omits `participants` to
   * stay light, so `participants.length` is always 0 there — use this instead). */
  participantCount: number;
}

interface MinuteResponse {
  id: string;
  project_id: string;
  version: number;
  is_current: boolean;
  topic: string;
  is_finished: boolean;
  points?: { point: string; conclusion?: string }[];
  participants?: {
    user_id: string;
    email: string;
    name: string;
    organization_id: string;
    signed: boolean;
  }[];
  participant_count: number;
}

function toMinute(data: MinuteResponse): Minute {
  return {
    id: data.id,
    projectId: data.project_id,
    version: data.version,
    isCurrent: data.is_current,
    topic: data.topic,
    isFinished: data.is_finished,
    points: (data.points ?? []).map((p) => ({ point: p.point, conclusion: p.conclusion ?? "" })),
    participants: (data.participants ?? []).map((p) => ({
      userId: p.user_id,
      email: p.email,
      name: p.name,
      organizationId: p.organization_id,
      signed: p.signed,
    })),
    participantCount: data.participant_count,
  };
}

export async function listMinutes(projectId: string): Promise<Minute[]> {
  const data = await apiFetch<MinuteResponse[]>(`/projects/${projectId}/minutes`);
  return data.map(toMinute);
}

export async function getMinute(minuteId: string): Promise<Minute> {
  return toMinute(await apiFetch<MinuteResponse>(`/minutes/${minuteId}`));
}

export async function createMinute(
  projectId: string,
  fields: { topic: string; points: MinutePoint[]; participants: { userId: string; organizationId: string }[] },
): Promise<Minute> {
  return toMinute(
    await apiFetch<MinuteResponse>(`/projects/${projectId}/minutes`, {
      method: "POST",
      body: {
        topic: fields.topic,
        points: fields.points.map((p) => ({ point: p.point, conclusion: p.conclusion })),
        participants: fields.participants.map((p) => ({ user_id: p.userId, organization_id: p.organizationId })),
      },
    }),
  );
}

/**
 * Edits create the minute's next version (ADR-0027) — this returns a
 * new id to move on to, with the same participants carried forward
 * unsigned (a changed record needs fresh signatures).
 */
export async function createMinuteVersion(
  minuteId: string,
  fields: { topic: string; points: MinutePoint[] },
): Promise<Minute> {
  return toMinute(
    await apiFetch<MinuteResponse>(`/minutes/${minuteId}/versions`, {
      method: "POST",
      body: {
        topic: fields.topic,
        points: fields.points.map((p) => ({ point: p.point, conclusion: p.conclusion })),
      },
    }),
  );
}

export async function finishMinute(minuteId: string): Promise<void> {
  await apiFetch<void>(`/minutes/${minuteId}/finish`, { method: "POST" });
}

/** Records the current user's own signature as a named participant. */
export async function signMinute(minuteId: string): Promise<void> {
  await apiFetch<void>(`/minutes/${minuteId}/sign`, { method: "POST" });
}

/** Enqueues a minute_pdf_export job (ADR-0044) for this minute.
 * idempotency_key is generated here (not server-side) so a retried click
 * reuses the same key instead of double-enqueuing. */
export async function exportMinutePDF(minuteId: string): Promise<{ jobId: string }> {
  const data = await apiFetch<{ job_id: string }>(`/minutes/${minuteId}/export`, {
    method: "POST",
    body: { idempotency_key: crypto.randomUUID(), locale: i18next.language },
  });
  return { jobId: data.job_id };
}
