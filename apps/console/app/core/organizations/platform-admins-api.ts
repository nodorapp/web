import { apiFetch } from "../http/client";

export interface PlatformAdmin {
  userId: string;
  email: string;
  displayName: string;
}

interface PlatformAdminResponse {
  user_id: string;
  email: string;
  display_name: string;
}

function toPlatformAdmin(data: PlatformAdminResponse): PlatformAdmin {
  return { userId: data.user_id, email: data.email, displayName: data.display_name };
}

export async function listPlatformAdmins(): Promise<PlatformAdmin[]> {
  const data = await apiFetch<PlatformAdminResponse[]>("/platform-admins");
  return data.map(toPlatformAdmin);
}

/** The API resolves the email to a user id itself — a platform admin
 * knows a colleague's email, never their internal user id. */
export async function addPlatformAdmin(email: string): Promise<void> {
  await apiFetch<void>("/platform-admins", { method: "POST", body: { email } });
}

export async function removePlatformAdmin(userId: string): Promise<void> {
  await apiFetch<void>(`/platform-admins/${userId}`, { method: "DELETE" });
}
