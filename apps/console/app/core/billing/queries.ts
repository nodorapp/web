import { queryOptions } from "@tanstack/react-query";
import { getSubscription, listPlans } from "./billing-api";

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
