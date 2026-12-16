import { queryOptions } from "@tanstack/react-query";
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
