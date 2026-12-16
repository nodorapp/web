import { queryOptions } from "@tanstack/react-query";
import { listMyOrganizations } from "./organizations-api";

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
