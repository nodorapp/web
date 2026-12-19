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

interface SessionSummary {
  id: string;
  device_id: string;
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
export function listSessions(): Promise<SessionSummary[]> {
  return apiFetch<SessionSummary[]>("/auth/sessions");
}

/** `DELETE /auth/sessions/{id}` — revokes one session. Responds 204. */
export function revokeSession(sessionId: string): Promise<void> {
  return apiFetch<void>(`/auth/sessions/${sessionId}`, { method: "DELETE" });
}
