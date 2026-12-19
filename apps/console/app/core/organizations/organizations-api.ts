import { apiFetch } from "../http/client";

// Branding applied to this organization's emails, and defaults a new
// member lands on before they've set their own preference. Every field
// is "" when unset — that means "use the product default", not that the
// organization explicitly chose an empty value.
export interface OrganizationSettings {
  logoUrl: string;
  accentColor: string;
  defaultTimezone: string;
  defaultLanguage: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  taxId: string;
  settings: OrganizationSettings;
}

interface OrganizationSettingsResponse {
  logo_url?: string;
  accent_color?: string;
  default_timezone?: string;
  default_language?: string;
}

interface OrganizationResponse {
  id: string;
  name: string;
  tax_id: string;
  settings?: OrganizationSettingsResponse;
}

function toOrganization(data: OrganizationResponse): OrganizationSummary {
  return {
    id: data.id,
    name: data.name,
    taxId: data.tax_id,
    settings: {
      logoUrl: data.settings?.logo_url ?? "",
      accentColor: data.settings?.accent_color ?? "",
      defaultTimezone: data.settings?.default_timezone ?? "",
      defaultLanguage: data.settings?.default_language ?? "",
    },
  };
}

export async function listMyOrganizations(): Promise<OrganizationSummary[]> {
  const data = await apiFetch<OrganizationResponse[]>("/organizations");
  return data.map(toOrganization);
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
          logo_url: fields.settings.logoUrl,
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

// Redeems an invitation email's link (ADR-0012): the organization the
// invite's token was for, now that this signed-in user has joined it.
// AcceptInvite doesn't touch current_organization_id on its own (ADR-0037),
// so the caller still has to switchOrganization to it afterward.
export async function acceptInvite(token: string): Promise<OrganizationSummary> {
  return toOrganization(
    await apiFetch<OrganizationResponse>("/invites/accept", { method: "POST", body: { token } }),
  );
}
