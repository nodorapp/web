import { queryOptions } from "@tanstack/react-query";
import { getSubscription, listEntitlements, listPlans, listPurchases } from "./billing-api";

export const plansQuery = () =>
  queryOptions({
    queryKey: ["plans"] as const,
    queryFn: listPlans,
  });

export const subscriptionQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "subscription"] as const,
    queryFn: () => getSubscription(organizationId),
  });

export const entitlementsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "usage"] as const,
    queryFn: () => listEntitlements(organizationId),
  });

export const purchasesQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "purchases"] as const,
    queryFn: () => listPurchases(organizationId),
  });
