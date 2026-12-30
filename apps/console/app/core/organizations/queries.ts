import { queryOptions } from "@tanstack/react-query";
import { listMyOrgPermissions } from "../rbac/permissions-api";
import { listAssignableOrgRoles } from "../rbac/roles-api";
import { listOrgMembers, listPendingInvites } from "./members-api";
import { getOrganization, getOrganizationLogoUrl, listMyOrganizations } from "./organizations-api";
import { listPlatformAdmins } from "./platform-admins-api";
import { getMyProfile } from "./profile-api";

export const meQuery = () =>
  queryOptions({
    queryKey: ["me"] as const,
    queryFn: getMyProfile,
  });

/**
 * Shared between a route's `clientLoader` (which warms the cache via
 * `queryClient.ensureQueryData`) and its component's `useQuery` — same
 * key, same fetcher, so both agree on what's cached.
 */
export const organizationsQuery = () =>
  queryOptions({
    queryKey: ["organizations"] as const,
    queryFn: listMyOrganizations,
  });

export const organizationQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId] as const,
    queryFn: () => getOrganization(organizationId),
  });

export const orgLogoQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "logo"] as const,
    queryFn: () => getOrganizationLogoUrl(organizationId),
  });

export const orgMembersQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "members"] as const,
    queryFn: () => listOrgMembers(organizationId),
  });

export const orgInvitesQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "invites"] as const,
    queryFn: () => listPendingInvites(organizationId),
  });

export const assignableOrgRolesQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "roles", "assignable"] as const,
    queryFn: () => listAssignableOrgRoles(organizationId),
  });

export const myOrgPermissionsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "permissions", "mine"] as const,
    queryFn: () => listMyOrgPermissions(organizationId),
  });

export const platformAdminsQuery = () =>
  queryOptions({
    queryKey: ["platform-admins"] as const,
    queryFn: () => listPlatformAdmins(),
  });
