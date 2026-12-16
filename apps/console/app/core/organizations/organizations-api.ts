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

export async function listMyOrganizations(): Promise<OrganizationSummary[]> {
  const data = await apiFetch<OrganizationResponse[]>("/organizations");
  return data.map((o) => ({ id: o.id, name: o.name, taxId: o.tax_id }));
}
