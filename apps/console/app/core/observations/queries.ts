import { queryOptions } from "@tanstack/react-query";
import { listClassifications } from "./classifications-api";
import { getObservation, listObservations } from "./observations-api";

export const observationsQuery = (projectId: string) =>
  queryOptions({
    queryKey: ["projects", projectId, "observations"] as const,
    queryFn: () => listObservations(projectId),
  });

export const observationQuery = (observationId: string) =>
  queryOptions({
    queryKey: ["observations", observationId] as const,
    queryFn: () => getObservation(observationId),
  });

export const observationClassificationsQuery = (organizationId: string) =>
  queryOptions({
    queryKey: ["organizations", organizationId, "observation-classifications"] as const,
    queryFn: () => listClassifications(organizationId),
  });
