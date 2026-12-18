import { apiFetch } from "../http/client";

export interface OrganizationSummary {
  id: string;
  name: string;
  taxId: string;
}

interface OrganizationResponse {
  id: string;
  name: string;
  tax_id: string;
}

function toOrganization(data: OrganizationResponse): OrganizationSummary {
  return { id: data.id, name: data.name, taxId: data.tax_id };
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
  fields: { name: string; taxId: string },
): Promise<OrganizationSummary> {
  return toOrganization(
    await apiFetch<OrganizationResponse>(`/organizations/${organizationId}`, {
      method: "PATCH",
      body: { name: fields.name, tax_id: fields.taxId },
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
