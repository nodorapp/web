import { apiFetch } from "../http/client";

/** Talks to the sessions module's HTTP routes, same as mobile's `AuthRemoteDatasource`. */

interface BackendSession {
  accessToken: string;
  refreshToken: string;
  /** True when this login cancelled a pending account deletion still within its 30-day grace period (ADR-0042). */
  accountReactivated: boolean;
}

interface LoginResponse {
  access_token: string;
  refresh_token: string;
  account_reactivated: boolean;
}

/** One active, signed-in device (ADR-0022) — the account page's session list is this, verbatim. */
export interface Session {
  id: string;
  deviceId: string;
  deviceName: string;
  platform: string;
  lastUsedAt: string;
  createdAt: string;
}

interface SessionResponse {
  id: string;
  device_id: string;
  device_name: string;
  platform: string;
  last_used_at: string;
  created_at: string;
}

function toSession(data: SessionResponse): Session {
  return {
    id: data.id,
    deviceId: data.device_id,
    deviceName: data.device_name,
    platform: data.platform,
    lastUsedAt: data.last_used_at,
    createdAt: data.created_at,
  };
}

/** `POST /auth/login` — exchanges a Firebase ID token for the backend's own session (ADR-0029). */
export async function login(params: {
  firebaseIdToken: string;
  deviceId: string;
}): Promise<BackendSession> {
  const data = await apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: {
      id_token: params.firebaseIdToken,
      device_id: params.deviceId,
      device_name: "web browser",
      platform: "web",
    },
  });

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    accountReactivated: data.account_reactivated,
  };
}

/** `GET /auth/sessions` — this user's active sessions across devices. */
export async function listSessions(): Promise<Session[]> {
  const data = await apiFetch<SessionResponse[]>("/auth/sessions");
  return data.map(toSession);
}

/** `DELETE /auth/sessions/{id}` — revokes one session. Responds 204. */
export function revokeSession(sessionId: string): Promise<void> {
  return apiFetch<void>(`/auth/sessions/${sessionId}`, { method: "DELETE" });
}
