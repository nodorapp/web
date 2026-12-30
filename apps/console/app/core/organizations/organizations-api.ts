import type { Entitlement } from "../billing/billing-api";
import { apiFetch } from "../http/client";
import { connectionFailure, serverFailure } from "../http/app-failure";

// Branding applied to this organization's emails, and defaults a new
// member lands on before they've set their own preference. Every field
// is "" when unset — that means "use the product default", not that the
// organization explicitly chose an empty value. The logo itself isn't
// here: it's an uploaded file (see uploadOrganizationLogo/
// getOrganizationLogoUrl below), not a settings field.
export interface OrganizationSettings {
  accentColor: string;
  defaultTimezone: string;
  defaultLanguage: string;
}

// OrganizationStatusSuspended mirrors organizations.OrganizationStatusSuspended
// (api/internal/organizations/domain.go, ADR-0052) — the only other value
// is "active".
export const OrganizationStatusSuspended = "suspended";

export interface OrganizationSummary {
  id: string;
  name: string;
  taxId: string;
  settings: OrganizationSettings;
  status: string;
  suspendedReason: string;
  suspendedAt: string | null;
}

interface OrganizationSettingsResponse {
  accent_color?: string;
  default_timezone?: string;
  default_language?: string;
}

interface OrganizationResponse {
  id: string;
  name: string;
  tax_id: string;
  settings?: OrganizationSettingsResponse;
  status: string;
  suspended_reason?: string;
  suspended_at?: string;
}

function toOrganization(data: OrganizationResponse): OrganizationSummary {
  return {
    id: data.id,
    name: data.name,
    taxId: data.tax_id,
    settings: {
      accentColor: data.settings?.accent_color ?? "",
      defaultTimezone: data.settings?.default_timezone ?? "",
      defaultLanguage: data.settings?.default_language ?? "",
    },
    status: data.status,
    suspendedReason: data.suspended_reason ?? "",
    suspendedAt: data.suspended_at ?? null,
  };
}

export async function listMyOrganizations(): Promise<OrganizationSummary[]> {
  const data = await apiFetch<OrganizationResponse[]>("/organizations");
  return data.map(toOrganization);
}

interface OrganizationUsageResponse {
  asset_type: string;
  limit?: number;
  used: number;
  allowed: boolean;
}

/** One row of the platform-admin directory (ADR-0051) — every
 * organization on the platform, not just the caller's own. planName/
 * subscriptionStatus/usage are "" / "" / [] when the API's own
 * BillingSummaryProvider wasn't wired in (shouldn't happen in practice,
 * but the type doesn't assume it). usage's shape is deliberately
 * identical to billing-api.ts's own Entitlement, so each entry can be
 * passed straight to UsageTile without converting it. */
export interface OrganizationDirectoryEntry {
  id: string;
  name: string;
  taxId: string;
  memberCount: number;
  ownerEmail: string;
  status: string;
  suspendedReason: string;
  suspendedAt: string | null;
  planName: string;
  subscriptionStatus: string;
  usage: Entitlement[];
  createdAt: string;
}

interface OrganizationDirectoryEntryResponse {
  id: string;
  name: string;
  tax_id: string;
  member_count: number;
  owner_email: string;
  status: string;
  suspended_reason?: string;
  suspended_at?: string;
  plan_name?: string;
  subscription_status?: string;
  usage?: OrganizationUsageResponse[];
  created_at: string;
}

function toOrganizationDirectoryEntry(data: OrganizationDirectoryEntryResponse): OrganizationDirectoryEntry {
  return {
    id: data.id,
    name: data.name,
    taxId: data.tax_id,
    memberCount: data.member_count,
    ownerEmail: data.owner_email,
    status: data.status,
    suspendedReason: data.suspended_reason ?? "",
    suspendedAt: data.suspended_at ?? null,
    planName: data.plan_name ?? "",
    subscriptionStatus: data.subscription_status ?? "",
    usage: (data.usage ?? []).map((u) => ({
      assetType: u.asset_type,
      limit: u.limit ?? null,
      used: u.used,
      allowed: u.allowed,
    })),
    createdAt: data.created_at,
  };
}

/** Platform-admin only — the API itself re-checks and returns a 403 for
 * anyone else. */
export async function listAllOrganizations(search: string): Promise<OrganizationDirectoryEntry[]> {
  const query = search !== "" ? `?search=${encodeURIComponent(search)}` : "";
  const data = await apiFetch<OrganizationDirectoryEntryResponse[]>(`/organizations/all${query}`);
  return data.map(toOrganizationDirectoryEntry);
}

export async function getOrganization(organizationId: string): Promise<OrganizationSummary> {
  return toOrganization(await apiFetch<OrganizationResponse>(`/organizations/${organizationId}`));
}

export async function createOrganization(fields: {
  name: string;
  taxId: string;
}): Promise<OrganizationSummary> {
  return toOrganization(
    await apiFetch<OrganizationResponse>("/organizations", {
      method: "POST",
      body: { name: fields.name, tax_id: fields.taxId },
    }),
  );
}

export async function updateOrganization(
  organizationId: string,
  fields: { name: string; taxId: string; settings: OrganizationSettings },
): Promise<OrganizationSummary> {
  return toOrganization(
    await apiFetch<OrganizationResponse>(`/organizations/${organizationId}`, {
      method: "PATCH",
      body: {
        name: fields.name,
        tax_id: fields.taxId,
        settings: {
          accent_color: fields.settings.accentColor,
          default_timezone: fields.settings.defaultTimezone,
          default_language: fields.settings.defaultLanguage,
        },
      },
    }),
  );
}

export async function deleteOrganization(organizationId: string): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}`, { method: "DELETE" });
}

/** Platform-admin only (ADR-0052) — the API itself re-checks and returns
 * a 403 for anyone else. reason is required: the directory and the
 * notification sent to every member both show it. */
export async function suspendOrganization(organizationId: string, reason: string): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/suspend`, { method: "POST", body: { reason } });
}

/** Platform-admin only (ADR-0052) — the API itself re-checks. */
export async function activateOrganization(organizationId: string): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/activate`, { method: "POST" });
}

interface LogoAssetResponse {
  id: string;
  mime_type: string;
  size_bytes: number;
  status: string;
  upload_url?: string;
}

// getOrganizationLogoUrl returns null when the organization has never
// confirmed a logo upload — the settings page falls back to showing no
// preview, not a broken image.
export async function getOrganizationLogoUrl(organizationId: string): Promise<string | null> {
  const data = await apiFetch<{ download_url?: string }>(`/organizations/${organizationId}/logo`);
  return data.download_url ?? null;
}

/**
 * Uploads an organization's logo straight to DigitalOcean Spaces
 * (ADR-0008), the same 3-step request/PUT/confirm flow as
 * uploadObservationPhoto (request a presigned PUT URL, send the file's
 * bytes directly to Spaces, then confirm) — just against the
 * organization's own logo endpoint instead of an observation's media
 * one, since the two live under different paths server-side.
 */
export async function uploadOrganizationLogo(organizationId: string, file: File): Promise<void> {
  const created = await apiFetch<LogoAssetResponse>(`/organizations/${organizationId}/logo`, {
    method: "POST",
    body: { mime_type: file.type, size_bytes: file.size },
  });
  if (created.upload_url === undefined) {
    throw serverFailure("Missing upload URL");
  }

  let putResponse: Response;
  try {
    putResponse = await fetch(created.upload_url, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
  } catch {
    throw connectionFailure();
  }
  if (!putResponse.ok) {
    throw serverFailure(`Upload to storage failed (${putResponse.status})`);
  }

  await apiFetch<LogoAssetResponse>(`/organizations/${organizationId}/logo/${created.id}/confirm`, {
    method: "POST",
  });
}

// Redeems an invitation email's link (ADR-0012): the organization the
// invite's token was for, now that this signed-in user has joined it.
// AcceptInvite doesn't touch current_organization_id on its own (ADR-0037),
// so the caller still has to switchOrganization to it afterward.
export async function acceptInvite(token: string): Promise<OrganizationSummary> {
  return toOrganization(
    await apiFetch<OrganizationResponse>("/invites/accept", { method: "POST", body: { token } }),
  );
}
